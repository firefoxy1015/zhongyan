import assert from "node:assert/strict";
import test from "node:test";
import {mkdir,readFile,readdir,writeFile} from "node:fs/promises";
import {unzipSync} from "fflate";
import {fileURLToPath} from "node:url";

import { chromium } from "playwright";
import {
  CHAPTER_ONE_DRAFT_SPECS,
  CHAPTER_ONE_ROOM_CLUE_IDS,
  CHAPTER_ONE_STORY_IDS,
  challengeForStory,
} from "../../app/lib/chapter-one/canon.ts";
import { chapterTwoVoiceAsset } from "../../app/lib/chapter-two/voice-assets.ts";
import { chapterOneReducer, initialChapterOneState, completeChapterOneForTests } from "../../app/lib/chapter-one/engine.ts";
import { transcript } from "../../app/lib/chapter-one/interrogation.ts";
import { HOMETOWN_FACTS,HOMETOWN_SOLUTION,CANONICAL_RESCUE_SEQUENCE,CORRIDOR_BEATS } from "../../app/lib/chapter-two/canon.ts";
import { initialStoryChapterState, storyChapterReducer } from "../../app/lib/story-chapters/engine.ts";
import { createEmptyStorySave, STORY_SAVE_KEY } from "../../app/lib/story-chapters/save.ts";
import { createEmptySoloSave } from "../../app/lib/chapter-two/save.ts";
import { initialChapterTwoState, chapterTwoReducer } from "../../app/lib/chapter-two/engine.ts";
import { chapterLabel } from "../../app/lib/journey.ts";
import { movesFor } from "../../app/chapter/table/layout.ts";
import { storyChapterSpec } from "../../app/lib/story-chapters/canon.ts";
import { STORY_CHAPTER_IDS } from "../../app/lib/story-chapters/types.ts";
import { storyVoiceAsset } from "../../app/lib/story-chapters/voice-assets.ts";
import { CHARACTER_VOICE_PROFILES } from "../../app/lib/testimony-speech.ts";
import { VOICE_ASSETS } from "../../app/lib/voice-assets.ts";

const portable = process.argv.includes("--portable");
const BASE_URL = portable ? new URL("../../outputs/zhongyan/index.html",import.meta.url)
  : new URL(process.env.E2E_BASE_URL ?? "http://127.0.0.1:4317");
const chapterRoute = path => (portable ? "#" : "") + path;
const currentRoute = url => portable ? new URL(url.hash.slice(1),"http://localhost") : url;
const artifacts = new URL(portable ? "../../outputs/playwright/portable/" : "../../outputs/playwright/",import.meta.url);
const LEGACY_SAVE_KEY = "zhongyan:solo-save:v2";
const RESPONSIVE_VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 1024, height: 600 },
  { width: 600, height: 600 },
  { width: 568, height: 320 },
  { width: 844, height: 390 },
];
async function launchSmokeBrowser() {
  const requested = process.env.E2E_BROWSER_CHANNEL?.trim();
  const candidates = requested
    ? [requested === "bundled" ? undefined : requested]
    : [undefined, "chrome", "msedge"];
  const failures = [];

  for (const channel of candidates) {
    try {
      return await chromium.launch({
        channel,
        headless: process.env.E2E_HEADED !== "1",
      });
    } catch (error) {
      failures.push(`${channel ?? "bundled Chromium"}: ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    }
  }

  throw new Error(`No Playwright-compatible browser could launch. Run \"npm run e2e:install\" or set E2E_BROWSER_CHANNEL. ${failures.join(" | ")}`);
}

async function installNativeAudioProbe(context) {
  await context.addInitScript(() => {
    const NativeAudio = window.Audio;
    const registry = [];
    Object.defineProperty(window, "__zhongyanE2eAudio", {
      configurable: true,
      value: registry,
    });
    function TrackedAudio(source) {
      const audio = new NativeAudio(source);
      registry.push(audio);
      return audio;
    }
    TrackedAudio.prototype = NativeAudio.prototype;
    Object.setPrototypeOf(TrackedAudio, NativeAudio);
    window.Audio = TrackedAudio;
  });
}

function installDiagnostics(page) {
  const failures = [];
  const sameOrigin = (url) => {
    try {
      return new URL(url).origin === BASE_URL.origin;
    } catch {
      return false;
    }
  };

  page.on("pageerror", (error) => failures.push(`pageerror: ${error.message}`));
  if (portable) page.on("request",request=>{
    if (/^https?:/.test(request.url())) failures.push("offline network request: "+request.url());
  });
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`console: ${message.text()}`);
  });
  page.on("requestfailed", (request) => {
    const error = request.failure()?.errorText ?? "unknown request failure";
    if (error.includes("ERR_ABORTED")) return;
    if (sameOrigin(request.url())) failures.push(`requestfailed: ${request.method()} ${request.url()} (${error})`);
  });
  page.on("response", (response) => {
    if (response.status() < 400 || !sameOrigin(response.url()) || response.url().endsWith("/favicon.ico")) return;
    failures.push(`http-${response.status()}: ${response.request().method()} ${response.url()}`);
  });

  return {
    assertClean(label) {
      const current = failures.splice(0);
      assert.deepEqual(current, [], `${label} emitted browser/runtime failures`);
    },
  };
}

async function dragChapterOneItem(page, item, slot, label) {
  const [sourceBox, targetBox] = await Promise.all([item.boundingBox(), slot.boundingBox()]);
  assert.ok(sourceBox && targetBox, `${label} has no pointer geometry`);
  await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, { steps: 12 });
  await page.mouse.up();
}

async function assertNoHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }));
  assert.equal(metrics.viewport, page.viewportSize()?.width, `${label} did not use the requested acceptance viewport`);
  assert.ok(metrics.documentWidth <= metrics.viewport + 1, `${label} document overflows horizontally: ${JSON.stringify(metrics)}`);
  assert.ok(metrics.bodyWidth <= metrics.viewport + 1, `${label} body overflows horizontally: ${JSON.stringify(metrics)}`);
}

async function verifyHttpAsset(page, voiceUrl, label) {
  const fullGet = await page.evaluate(async (source) => {
    const response = await fetch(source, { cache: "no-store" });
    const bytes = await response.arrayBuffer();
    return {
      bytes: bytes.byteLength,
      contentType: response.headers.get("content-type") ?? "",
      status: response.status,
      url: response.url,
    };
  }, voiceUrl.href);
  assert.equal(fullGet.status, 200, `${label} same-origin full MP3 request did not return 200`);
  assert.equal(fullGet.url, voiceUrl.href, `${label} full MP3 request resolved to an unexpected URL`);
  assert.match(fullGet.contentType, /^audio\/(mpeg|mp3)(?:;|$)/i, `${label} returned the wrong MP3 content type`);
  assert.ok(fullGet.bytes > 0, `${label} returned an empty MP3`);
}

async function assertFixedVoicePlayback(page, { asset, button, errorText = "未能播放，重试", idleText = "播放语音", label }) {
  assert.ok(asset, `${label} has no registered fixed voice asset`);
  const voiceUrl = new URL((portable ? "." : "")+asset.src, page.url());
  assert.equal(voiceUrl.origin, new URL(page.url()).origin, `${label} voice asset is not same-origin`);
  if (!portable) await verifyHttpAsset(page,voiceUrl,label);

  await page.evaluate(() => {
    window.__zhongyanE2eAudio.splice(0);
  });
  const mediaResponsePromise = !portable && page.waitForResponse((response) => (
    response.url() === voiceUrl.href
    && response.request().resourceType() === "media"
  ));
  assert.equal(await button.isEnabled(), true, `${label} play button is disabled`);
  assert.equal((await button.textContent())?.trim(), idleText, `${label} does not expose the expected play action`);
  await button.click();
  if (mediaResponsePromise) {
    const mediaResponse=await mediaResponsePromise;
    assert.ok([200, 206].includes(mediaResponse.status()), `${label} media request returned ${mediaResponse.status()}`);
    assert.equal(new URL(mediaResponse.url()).origin, voiceUrl.origin, `${label} media response is not same-origin`);
    if (mediaResponse.status() === 206) {
      assert.match(mediaResponse.request().headers().range ?? "", /^bytes=/, `${label} returned 206 without a Range request`);
    }
  }

  await button.filter({ hasText: "停止" }).waitFor({ state: "visible" });
  await page.waitForFunction((source) => {
    const expected = new URL(source, location.href).href;
    const audio = [...window.__zhongyanE2eAudio].reverse().find((candidate) => candidate.src === expected);
    return Boolean(
      audio
      && audio instanceof HTMLAudioElement
      && audio.readyState >= HTMLMediaElement.HAVE_METADATA
      && Number.isFinite(audio.duration)
      && audio.duration > 0
      && (!audio.paused || audio.currentTime > 0),
    );
  }, voiceUrl.href);
  const playback = await page.evaluate((source) => {
    const expected = new URL(source, location.href).href;
    const audio = [...window.__zhongyanE2eAudio].reverse().find((candidate) => candidate.src === expected);
    return audio ? {
      currentTime: audio.currentTime,
      duration: audio.duration,
      errorCode: audio.error?.code ?? null,
      isHtmlAudio: audio instanceof HTMLAudioElement,
      paused: audio.paused,
      readyState: audio.readyState,
      src: audio.src,
    } : null;
  }, voiceUrl.href);
  assert.ok(playback?.isHtmlAudio, `${label} did not use a native HTMLAudioElement`);
  assert.equal(playback.src, voiceUrl.href, `${label} played an unexpected source`);
  assert.ok(playback.readyState >= 1 && Number.isFinite(playback.duration) && playback.duration > 0, `${label} did not decode metadata`);
  assert.ok(!playback.paused || playback.currentTime > 0, `${label} never started playback`);
  assert.equal(playback.errorCode, null, `${label} HTMLAudioElement reported a media error`);
  assert.equal(await page.getByText(errorText, { exact: true }).count(), 0, `${label} rendered voiceError`);

  if (await button.filter({ hasText: "停止" }).isVisible()) await button.click();
}

const exact = (page,name) => page.getByRole("button",{name,exact:true});
const press = (page,name) => exact(page,name).click();
const pin = (page,id) => page.locator('[data-scene-id="'+id+'"]');
const by = (page,attr,value) => page.locator('[data-'+attr+'="'+value+'"]');
const save1="zhongyan:chapter-one-session:v1";
const load = (page,key) => page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const pref="zhongyan:preferences:v1";

async function newSession(browser,viewport={width:1366,height:768},reduce=true) {
  const context=await browser.newContext({viewport,reducedMotion:reduce?"reduce":"no-preference"});
  if (portable) await context.setOffline(true);
  await installNativeAudioProbe(context);
  const page=await context.newPage();
  page.setDefaultTimeout(6500);
  const monitor=installDiagnostics(page);
  // Streaming background audio may keep a range request open after the menu is interactive.
  await page.goto(BASE_URL.href,{ waitUntil:"domcontentloaded" });
  await page.getByRole("button",{name:"开始游戏",exact:true,disabled:false}).waitFor();
  return {context,page,monitor};
}

async function jump(page,id) {
  await page.getByText("测试人员调试入口").first().click();
  await press(page,"直接进入"+chapterLabel(id));
  await page.waitForSelector(id===1 ? "[data-ch1-beat]" : "[data-scene-id]");
  await page.waitForURL(url=>currentRoute(url).searchParams.get("trial")==="1" && !currentRoute(url).searchParams.has("fresh"));
}

async function enterRoom(page,skip=false) {
  if (skip) await press(page,"跳过序幕");
  else {
    await press(page,"环顾圆桌");
    assert.equal(await page.locator("[data-opening-seat]").count(),10);
    await by(page,"opening-seat","2").click();
    assert.equal(await exact(page,"盯住他").count(),0);
    await by(page,"opening-seat","4").click();
    for (const label of ["盯住他","屏住呼吸","抬起头","听他讲规则","接过卡片"]) await press(page,label);
  }
  assert.equal(await page.getByText("说谎者",{exact:true}).count(),1,"only the chapter heading is public");
  await press(page,"翻开身份牌");
  await page.getByText("你的身份",{exact:true}).waitFor();
  await press(page,"扣住卡片，开始游戏");
  await press(page,"回到桌面");
  await page.locator("[data-ch1-table-scene]").waitFor();
}

if (portable) test("portable ZIP contains precisely the tested game files",async()=>{
  const root=new URL("../../outputs/zhongyan/",import.meta.url);
  const archive=unzipSync(await readFile(new URL("../zhongyan-offline.zip",root)));
  const names=Object.keys(archive);
  const disk=(await readdir(root,{recursive:true,withFileTypes:true})).filter(file=>file.isFile());
  assert.equal(names.length,disk.length);
  for (const name of names) {
    assert.match(name,/^zhongyan\/(?:index\.html|game\.(?:css|js)|favicon\.svg|README\.txt|LICENSES\.txt|(?:art|audio)\/[\w./-]+\.(?:mp3|wav|webp|svg))$/);
    assert.ok(!name.includes(".."));
    assert.ok((await readFile(new URL("../"+name,root))).equals(archive[name]),name);
  }
  assert.equal(names.filter(n=>n.endsWith(".mp3")).length,155);
});

test("chapter list: unlocks, saved game, cancel restart and all eleven covers",async()=>{
  const browser=await launchSmokeBrowser();
  try {
    const {page,monitor}=await newSession(browser,{width:320,height:568});
    const chapters=page.getByRole("navigation",{name:"全部章节"});
    await press(page,"章节目录");
    assert.equal(await chapters.locator("button").count(),11);
    assert.equal(await chapters.locator("button:disabled").count(),10);
    await press(page,"关闭");
    await press(page,"开始游戏");
    await enterRoom(page,true);
    const home=async()=>{
      await press(page,"游戏菜单");
      await page.getByRole("link",{name:"主菜单"}).click();
      await page.waitForURL(url=>currentRoute(url).pathname==="/");
      await exact(page,"章节目录").waitFor();
      await exact(page,"继续游戏").waitFor();
    };
    await home();
    await press(page,"章节目录");
    await press(page,"从头重玩");
    await press(page,"取消");
    await press(page,"继续本章");
    await page.locator("[data-ch1-table-scene]").waitFor();
    await home();
    const completedChapters=Array.from({length:11},(_,i)=>i+1);
    await page.evaluate(([key,value])=>localStorage.setItem(key,JSON.stringify(value)),
      [STORY_SAVE_KEY,{...createEmptyStorySave(),completedChapters}]);
    await page.reload({waitUntil:"domcontentloaded"});
    await press(page,"章节目录");
    await chapters.locator("button:enabled").nth(10).waitFor();
    for(const button of await chapters.locator("button").all()){
      await button.click();
      await page.locator('dialog [style*="background-image"]').first().evaluate(el=>{
        const img=new Image();
        img.src=getComputedStyle(el).backgroundImage.slice(5,-2);
        return img.decode();
      });
    }
    monitor.assertClean("chapter list");
  } finally {
    await browser.close();
  }
});

async function firstChapter(page) {
  const used=async()=>Number(await page.locator("[data-clock-minutes]").getAttribute("data-clock-minutes"));
  await press(page,"开始游戏");
  await enterRoom(page);
  assert.equal(await used(),0);
  const room=CHAPTER_ONE_ROOM_CLUE_IDS.filter(id=>id!=="identity");
  for (const [index,id] of room.entries()) {
    await by(page,"room-clue-id",id).click();
    await by(page,"ch1-observation-focus",id).waitFor();
    if (id==="wall-grid") {
      await page.locator("[data-room-sketch] svg").waitFor();
      assert.doesNotMatch(await page.locator("dialog").innerText(),/三格|四格|横四|竖三/);
      await shot(page,"qa-sketch-"+page.viewportSize().width);
    }
    await press(page,"记下线索 · 1 分钟");
    assert.equal(await used(),index+1);
  }
  await by(page,"room-clue-id",room[0]).click();
  await press(page,"已记录 · 返回");
  assert.equal(await used(),6);
  for (const [index,id] of CHAPTER_ONE_STORY_IDS.entries()) {
    const seat=by(page,"seat-id",id);
    const challenge=challengeForStory(id);
    await seat.click();
    await by(page,"ch1-witness-focus",id).waitFor();
    await press(page,"记录证词 · 1 分钟");
    const mark=option=>by(page,"quote",challenge.options.indexOf(option));
    const ask=page.locator("dialog [data-question-confirm]");
    assert.equal(await ask.isDisabled(),true);
    assert.equal(await page.locator("dialog [data-quote]").count(),3);
    const word=transcript(id).spans.find(x=>x.option===challenge.answer);
    assert.equal(await mark(challenge.answer).innerText(),word.phrase);
    if (!index) {
      const wrong=challenge.options.find(o=>o!==challenge.answer);
      const cost=await used();
      await mark(wrong).click();
      await mark(wrong).click();
      assert.equal(await ask.isDisabled(),true);
      assert.equal(await used(),cost);
      await mark(wrong).click();
      await ask.click();
      assert.equal(await used(),cost+3);
      assert.ok(await mark(wrong).isDisabled());
      await page.locator("dialog [role=alert]").waitFor();
    }
    await mark(challenge.answer).click();
    await ask.click();
    await page.locator("dialog article .zy-voice").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("dialog[open]").waitFor({state:"hidden"});
    assert.equal(await seat.getAttribute("data-checked"),"true");
  }
  assert.equal(await used(),27);
  await press(page,"手记");
  await press(page,"证词");
  await page.getByText(/甜甜.*回听/).first().waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await used(),27);
  await page.locator("[data-available=true]").first().click();
  for (const [id,puzzle] of Object.entries(CHAPTER_ONE_DRAFT_SPECS)) {
    await by(page,"ch1-draft-tab",id).click();
    await by(page,"draft-id",id).waitFor();
    await by(page,"draft-id",id).locator("img").evaluateAll(async images=>{
      await Promise.all(images.map(img=>img.decode()));
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    });
    await shot(page,"qa-draft-"+id+"-"+page.viewportSize().width);
    const hand=page.locator('[aria-label="证物手牌"]');
    assert.deepEqual(await hand.locator("button").evaluateAll(buttons=>buttons
      .filter(b=>b.scrollHeight>b.clientHeight+2 || b.scrollWidth>b.clientWidth+2)
      .map(b=>b.innerText)),[],id+" unreadable evidence");
    if(page.viewportSize().width===320 && id==="case-thread"){
      await press(page,"翻看更多手牌");
      assert.ok(await hand.evaluate(el=>el.scrollTop>0));
    }
    if (id==="air-ledger") {
      await page.getByText("摊开刻线图").click();
      await page.locator("dialog [data-room-sketch]").waitFor();
      await page.getByText("摊开刻线图").click();
    }
    for (const [i,slot] of puzzle.slots.entries()) {
      const target=by(page,"draft-slot-id",slot.id);
      await target.click();
      if (!i && id==="case-thread") {
        await press(page,"全部");
        const wrong=by(page,"draft-item-id","room:wall-grid");
        await wrong.scrollIntoViewIfNeeded();
        if(page.viewportSize().width>900) await dragChapterOneItem(page,wrong,target,"first draft drag");
        else await wrong.click();
        await target.locator('[data-evidence-id="room:wall-grid"]').waitFor();
        await press(page,"按类");
        continue;
      }
      await by(page,"draft-item-id",slot.answerItemId).click();
      await by(page,"evidence-id",slot.answerItemId).and(target.locator("span")).waitFor();
    }
    if (id==="case-thread") {
      await press(page,"验证推演");
      assert.equal(await used(),31);
      assert.equal(await page.locator("[data-draft-slot-id][data-invalid=true]").count(),1);
      await page.locator("[data-draft-hint]").filter({hasText:"借口"}).waitFor();
      await press(page,"验证推演");
      assert.equal(await used(),31,"charging again for the same rejected theory");
      await by(page,"draft-slot-id",puzzle.slots[0].id).click();
      await by(page,"draft-item-id",puzzle.slots[0].answerItemId).click();
    }
    await press(page,"验证推演");
    await page.locator('[data-draft-id="'+id+'"][data-solved=true]').waitFor();
  }
  await press(page,"合上草稿，拿起白纸");
  await by(page,"ballot-target-id","qixia").click();
  await press(page,"确认落笔");
  await by(page,"ch1-outcome","wrong-vote").waitFor();
  await press(page,"回到投票前");
  await by(page,"ballot-target-id","renyang").click();
  await press(page,"确认落笔");
  await by(page,"ch1-outcome","success").waitFor();
  assert.equal((await load(page,save1)).state.status.kind,"complete");
}

async function investigate(page,scene) {
  const field=pin(page,scene);
  await field.waitFor();
  const points=field.locator("[data-observation-id]");
  for (const point of await points.all()) {
    if (await point.getAttribute("aria-pressed")==="false") await point.click();
  }
  await field.locator("[data-scene-action]").click();
}

async function secondChapter(page) {
  await investigate(page,"aftermath-0");
  await by(page,"reason","avoid-pain").click();
  await page.locator("dialog [role=alert] p").first().waitFor();
  assert.equal((await load(page,LEGACY_SAVE_KEY)).chapterTwo.storyClockMinute,61);
  await by(page,"reason","protect-mask").click();
  await investigate(page,"hometown-map-0");
  for (const fact of HOMETOWN_FACTS) await by(page,"place-id",fact.placeId).click();
  for (const [i,group] of HOMETOWN_SOLUTION.strokes.entries()) {
    await by(page,"stroke",i).click();
    for (const id of group) await by(page,"place-id",id).click();
  }
  await by(page,"turn","right").click();
  await investigate(page,"shield-assembly-0");
  await by(page,"discard","large-decoy").click();
  const pieces=await page.locator("[data-wedge-id]").all();
  assert.equal(pieces.length,9);
  for (const piece of pieces) {
    for (let i=0;i<3 && (await piece.getAttribute("data-orientation"))!=="tip-in";i++) await piece.click();
    assert.equal(await piece.getAttribute("data-orientation"),"tip-in");
  }
  await press(page,"合力举盾");
  await investigate(page,"harpoon-rescue-0");
  for (const id of CANONICAL_RESCUE_SEQUENCE) await by(page,"rescue",id).click();
  await investigate(page,"sky-death-0");
  for (const value of ["sheep-can-lie","under-holes","ceiling-anchor","vertical-then-horizontal"]) await by(page,"value",value).click();
  await press(page,"照此站位");
  await investigate(page,"yes-no-0");
  await by(page,"token-id","if").click();
  await press(page,"向人蛇提问");
  assert.equal((await load(page,LEGACY_SAVE_KEY)).chapterTwo.questionCount,1);
  await press(page,"清空词片");
  for (const token of ["if","my-next-question","will-you-pull","your-answer","same-as-this"]) await by(page,"token-id",token).click();
  await press(page,"向人蛇提问");
  for (let i=0;i<CORRIDOR_BEATS.length;i++) await investigate(page,"zodiac-corridor-"+i);
  await investigate(page,"termination-reveal-0");
  await by(page,"ending","complete").waitFor();
  assert.equal((await load(page,LEGACY_SAVE_KEY)).chapterTwo.daoCount,4);
}

const sequences={
  method:["scatter","dark","cans"],sequence:["remove","burn","kill"],ranks:["chu","yun","zhang"],
  questions:["exit","kill","mistake"],"rescue-phase":["valve","glass","wire"],
  "treatment-order":["wood","fire","bandage"],"message-order":["sleep","reply","away"],"question-order":["passengers","needs","parking"],
};
async function move(page,step) {
  const {id}=step;
  await by(page,"move",id).waitFor();
  const clickList=async(attr,ids)=>{ for (const key of ids) await by(page,attr,key).click(); };
  const strike={"inference":[1],"store-conclusion":[0,3],"fifty-two":[1,2],"death-cause":[2,3],"mechanism":[0,3],"spy-choice":[0,1],"known-board":[2],"driver-status":[0,3],"edge-conclusion":[0,2],"tenth-status":[1,2]};
  if (strike[id]) return clickList("scrap",strike[id]);
  if (sequences[id]) return clickList("tile",sequences[id]);
  switch(id) {
    case "response":return clickList("assign",["n","n","n"]);
    case "plan":return clickList("assign",["l","s","s","s"]);
    case "payment":return clickList("payee",[0,1]);
    case "year-conclusion":return clickList("axis",[1,3]);
    case "witness":return clickList("file",["witness-0-1","witness-1-0","witness-2-1","witness-3-0"]);
    case "incident":return clickList("file",["incident-0-0","incident-1-1","incident-2-0","incident-3-0"]);
    case "ties":
      await clickList("debt",[1,3]);
      await by(page,"debtor",1).click();
      return clickList("debt",[4,6,7]);
    case "spy-slot":return clickList("spy",["old-lu","jiang-ruoxue"]);
    case "home-conclusion":return clickList("trace",[1,2,0,2]);
    case "promises":return clickList("promise",[2,0]);
    case "zhao-proposal":return clickList("join",["zhang","zhao"]);
    case "target":
      await page.getByLabel("期限",{exact:true}).fill("10");
      return page.getByLabel("全队目标",{exact:true}).fill("3600");
    case "dao-fate":return clickList("assign",["f","f","f","f"]);
    case "silence-means":return clickList("palm",[0,1]);
    case "action":return clickList("palm",[1]);
    case "truth-map":return clickList("lens",["0-f","1-t"]);
    case "timers":
      await page.getByLabel("每件货物分钟",{exact:true}).fill("3");
      return page.getByLabel("解救人质分钟",{exact:true}).fill("30");
    case "qixia-carry":return clickList("pack",[0]);
    case "rememberer":return clickList("recall",["qixia"]);
    case "defense":return clickList("hinge-group",[0,0,1,1,2,2]);
    case "physical":return clickList("thread",["ceiling","blade"]);
    case "knowledge":return clickList("thread",["engraving","voice"]);
    case "movement":return clickList("choice",["slow-silent","slow-silent","slow-silent"]);
    case "pair":return clickList("take",["w","b"]);
    case "amu-payment":return clickList("offer",["0-15","1-5"]);
    case "walk-distance":
      await page.getByLabel("小时",{exact:true}).fill("7");
      return page.getByLabel("公里",{exact:true}).fill("20");
    case "first-reward":return clickList("reward",[1,3,2,0]);
    case "answers":
      await clickList("ask",[1,2,3,4]);
      return clickList("avoid",["T","L"]);
    case "relay":return clickList("relay",["lock","send","key","send","key","open"]);
    case "destructible":return clickList("destroy",["0-1","1-1","2-0","3-1"]);
    case "ox-ledger":for(let i=0;i<4;i++)await press(page,"结余筹码加一");return;
    case "prisoners":return clickList("station",["t","c"]);
    case "objects":return clickList("station",["t","h"]);
    case "date":return clickList("phone-key",[..."20100522"]);
    case "ymwdh-tail":return clickList("chalk",["M","S"]);
    case "transform":return clickList("operation",["grind","grind","grind","grind","mix"]);
    case "daily-dose":return page.getByLabel("分装",{exact:true}).fill("10");
    case "trade":return clickList("tool",["hook","pay"]);
    case "explorers":return clickList("member",["qixia","qiao","tiantian","lin"]);
    case "core":return clickList("member",["qiao","tiantian","lin"]);
    case "teams":return clickList("lamp",["qixia","qiao","tiantian","tiantian","lin","lin"]);
    case "dao":return clickList("token",[0]);
    case "tickets":return clickList("token",[0,1,2,3]);
    case "years":return clickList("year",[2022,2006,2019,2068]);
    case "bags":
      await page.getByLabel("齐夏的袋子").fill("24");
      return press(page,"其余三袋跟齐夏一样多");
    case "split":
      await page.getByLabel("左碗黑子").fill("1");
      await page.getByLabel("左碗白子").fill("0");
      assert.equal(await page.locator("[data-stone]").count(),100);
      return page.getByText(/74\.747%/).waitFor();
    case "probability":
      assert.equal(await page.locator("[data-stone]").count(),100);
      await page.getByLabel("胜率分子").fill("148");
      await page.getByLabel("胜率分母").fill("198");
      return page.getByText(/74\.747%/).waitFor();
    case "roles":return clickList("hand",["qixia","lin"]);
    case "net-check":
      await page.getByLabel("支票净额").fill("152");
      return page.getByLabel("实际损失").fill("48");
    case "cash": case "prize": case "tax":
      return page.locator("dialog input").fill(step.fields[0].correctValue);
    case "body-day":return clickList("day",[11]);
    case "mind-day":return clickList("day",[4]);
    case "memory-action":await press(page,"翻开身份牌");break;
  }
  return by(page,"choice",step.fields[0].correctValue).click();
}

async function story(page,id) {
  const chapter=storyChapterSpec(id);
  for (const scene of chapter.scenes) {
    await pin(page,scene.id).waitFor();
    await investigate(page,scene.id);
    if (!scene.puzzle) {
      if (scene.id==="c6-gokudo") {
        await page.locator('[data-scene-id="c6-gokudo"][data-done=true]').waitFor();
        await by(page,"scene-action",scene.id).click();
      }
      continue;
    }
    const steps=movesFor(scene,scene.puzzle);
    for (const [index,step] of steps.entries()) {
      await move(page,step);
      await checkWorkbench(page,scene.id+" / "+step.id);
      if(["spy-slot","reward-custody","promises","home-conclusion","zhao-proposal","target","year-conclusion","witness","ties","store-conclusion","response","defense","timers","action","truth-map","qixia-carry","rememberer","payment","dao-fate","opening","qixia-role","first","second","third","movement","keep","pair","location","before","walk-distance","first-reward","roles","wager","return-purse","answers","split","probability","trade","relay","date","physical","body-day","first-hit","years","method","objects","message-order","transform","memory-action","dao","front"].includes(step.id)){
        await shot(page,"action-"+step.id+"-"+page.viewportSize().width);
      }
      const last=index===steps.length-1;
      await by(page,"confirm",String(last)).click();
    }
    await page.locator('[data-scene-id="'+scene.id+'"][data-done=true]').waitFor({timeout:12000});
    await by(page,"scene-action",scene.id).click();
  }
  await by(page,"ending","complete").waitFor();
  const saved=(await load(page,STORY_SAVE_KEY)).chapters[id];
  assert.equal(saved.status.kind,"complete");
  assert.equal(saved.pressure,0);
  assert.deepEqual(saved.daoLedger,chapter.completionDaoLedger);
  for (const [account,amount] of Object.entries(saved.daoLedger)) {
    if (amount) assert.equal(Number(await by(page,"account",account).locator("b").textContent()),amount);
  }
}

async function staleDestination(page,id) {
  if (id===2) {
    const envelope=await load(page,LEGACY_SAVE_KEY);
    envelope.chapterTwo={...initialChapterTwoState(),scene:"complete",status:{kind:"complete"},daoCount:4};
    await page.evaluate(([key,value])=>localStorage.setItem(key,JSON.stringify(value)),[LEGACY_SAVE_KEY,envelope]);
    return;
  }
  const envelope=(await load(page,STORY_SAVE_KEY)) ?? createEmptyStorySave();
  envelope.chapters[id]={...initialStoryChapterState(id),status:{kind:"complete"}};
  await page.evaluate(([key,value])=>localStorage.setItem(key,JSON.stringify(value)),[STORY_SAVE_KEY,envelope]);
}

for(const viewport of [{width:1366,height:768},{width:320,height:568}])
test("all eleven chapters at "+viewport.width+" via real controls, including stale destination saves", {timeout:420000},async t=>{
  const browser=await launchSmokeBrowser();
  try {
    const {page,monitor}=await newSession(browser,viewport);
    for (let id=1;id<=11;id++) {
      await t.test("chapter "+id,async()=>{
        if (id===1) await firstChapter(page);
        else {
          await staleDestination(page,id);
          await page.locator('a[href="'+chapterRoute("/chapter/"+id+"?fresh=1")+'"]').click();
          await page.waitForURL(url=>currentRoute(url).pathname==="/chapter/"+id && !currentRoute(url).searchParams.has("fresh"));
          await page.waitForSelector("[data-scene-id]");
          assert.equal(await page.locator("[data-ending]").count(),0);
          if (id===2) await secondChapter(page);
          else await story(page,id);
        }
        monitor.assertClean("chapter "+id);
      });
      if (id===1 ? !(await by(page,"ch1-outcome","success").count()) : !(await by(page,"ending","complete").count())) {
        await shot(page,"failed-c"+id+"-"+viewport.width);
        break;
      }
    }
    if (await by(page,"ending","complete").count() && (await load(page,STORY_SAVE_KEY))?.activeChapter===11) {
      assert.equal((await load(page,STORY_SAVE_KEY)).completedChapters.length,11);
      await page.goto(BASE_URL.href);
      await exact(page,"回顾旅程").waitFor();
    }
  } finally { await browser.close(); }
});

const shot=async (page,id)=>{
  await mkdir(artifacts,{recursive:true});
  await page.screenshot({path:fileURLToPath(new URL(id+".png",artifacts))});
};

async function restoreScene(page,chapter,scene) {
  let envelope,key,id;
  if(chapter===2){
    key=LEGACY_SAVE_KEY;
    envelope=createEmptySoloSave();
    envelope.completedChapters=[1];
    envelope.chapterTwo=chapterTwoReducer({...initialChapterTwoState(),checkpoint:scene},{type:"RETRY_CHECKPOINT"});
    id=envelope.chapterTwo.scene+"-"+envelope.chapterTwo.narrativeBeat;
  } else {
    key=STORY_SAVE_KEY;
    envelope=createEmptyStorySave();
    envelope.completedChapters=Array.from({length:chapter-1},(_,i)=>i+1);
    envelope.activeChapter=chapter;
    envelope.chapters[chapter]=storyChapterReducer({
      ...initialStoryChapterState(chapter),
      status:{kind:"death",checkpointSceneId:scene.id,failureId:"test",reason:""},
    },{type:"RETRY_CHECKPOINT"});
    id=scene.id;
  }
  await page.evaluate(([key,value])=>sessionStorage.setItem(key,JSON.stringify(value)),[key,envelope]);
  if (portable) await page.goto("about:blank");
  await page.goto(new URL(chapterRoute("/chapter/"+chapter+"?trial=1"),BASE_URL).href,{waitUntil:"domcontentloaded"});
  await pin(page,id).waitFor();
  return id;
}

async function checkGeometry(page, label) {
  const issues=await page.evaluate(async ()=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const problems=[];
    const box=el=>el.getBoundingClientRect();
    const name=el=>el.dataset.observationId || el.dataset.stagePropId || el.dataset.sceneAction ||
      el.dataset.roomClueId || el.dataset.portraitId || el.getAttribute("aria-label") || el.tagName;
    const all=sel=>Array.from(document.querySelectorAll(sel));
    const images=all("[data-opening-seat] img, [data-portrait-index] img, [data-seat-id] img, [data-stage-prop-id] img");
    await Promise.all(images.map(async el=>{
      await el.decode().catch(()=>{});
      if (!el.naturalWidth || !el.naturalHeight || box(el).height<20 || box(el).width<20 || getComputedStyle(el).objectFit!=="contain")
        problems.push("cut off / missing art "+el.alt);
    }));
    const hit=all("[data-opening-seat], [data-observation-id], [data-stage-prop-id], [data-scene-action], [data-room-clue-id]");
    const areas=[...hit,...all(".zy-hud, [data-portrait-index], [data-seat-id], [data-scene-id] h1")];
    for(const [i,el] of hit.entries()) {
      const a=box(el);
      if (a.left < -1 || a.top < -1 || a.right > innerWidth+1 || a.bottom > innerHeight+1)
        problems.push("outside "+name(el)+" "+Math.round(a.x)+","+Math.round(a.y));
      if(a.height<43.9 || a.width<43.9) problems.push("small "+name(el)+" "+Math.floor(a.width)+"x"+Math.floor(a.height));
      if(!el.contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2))) problems.push("blocked "+name(el));
      for (const other of areas.slice(i+1)){
        const b=box(other);
        const x=Math.min(a.right,b.right)-Math.max(a.left,b.left);
        const y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
        if(x>1 && y>1)problems.push(name(el)+"/"+name(other)+" overlap "+Math.round(x)+"x"+Math.round(y));
      }
    }
    for(const el of all('[aria-label="现场记录"], dialog, .zy-modal-content, [data-move], .zy-hud, nav, .zy-voice, [data-portrait-index] figcaption')) {
      if(el.scrollWidth>el.clientWidth+2 && el.clientWidth>0)problems.push("clipped "+name(el)+" "+el.clientWidth+"/"+el.scrollWidth);
    }
    return problems;
  });
  await assertNoHorizontalOverflow(page,label);
  return issues;
}

test("viewport matrix: stages, portraits and the separate empty mask", {timeout:450000},async()=>{
  const browser=await launchSmokeBrowser();
  const failures=[];
  try {
    const {page,monitor}=await newSession(browser);
    await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({autoVoice:false,muted:true})),pref);
    await jump(page,1);
    await press(page,"环顾圆桌");
    await by(page,"opening-seat",4).click();
    const sweep=async(id)=>{
      for(const size of RESPONSIVE_VIEWPORTS){
        await page.setViewportSize(size);
        const label=id+" / "+size.width+"x"+size.height;
        const issues=await checkGeometry(page,label);
        if (issues.length) failures.push([label,...issues]);
        if(["prologue","round-table","c8-empty-mask","c3-store","c6-gokudo","c11-new-team","c9-double-lock-relay","c11-empty-home","c8-sacrifice-sequence","c5-entry"].includes(id) && [320,390,1366,844].includes(size.width))
          await shot(page,"qa-"+id+"-"+size.width);
      }
      monitor.assertClean(id);
    };
    await sweep("prologue");
    await enterRoom(page,true);
    await sweep("round-table");
    for(const checkpoint of ["c2-a","c2-b","c2-c","c2-d","c2-e","c2-f","c2-g","c2-h"]){
      await sweep(await restoreScene(page,2,checkpoint));
    }
    for(const chapter of STORY_CHAPTER_IDS){
      for(const scene of storyChapterSpec(chapter).scenes){
        await restoreScene(page,chapter,scene);
        assert.equal(await page.locator("[data-portrait-index]").count(),scene.portraitIds.length,scene.id+" missing actors");
        if(scene.id==="c8-empty-mask"){
          assert.equal(await page.locator("[data-stage-prop-id]").count(),1);
          await page.locator("[data-stage-prop-id]").click();
          await page.locator("dialog img").waitFor();
          await page.keyboard.press("Escape");
        }
        await sweep(scene.id);
      }
    }
    await writeFile(new URL("geometry-failures.json",artifacts),JSON.stringify(failures,null,2));
    if (failures.length) {
      assert.fail(failures.length+" scene/viewport failures. First: "+JSON.stringify(failures.slice(0,8)));
    }
  } finally { await browser.close(); }
});

test("scene lens: keyboard, drag, pinch and rotation do not spend investigation minutes", {timeout:60000},async()=>{
  const browser=await launchSmokeBrowser();
  try {
    const {page,context,monitor}=await newSession(browser,{width:390,height:844});
    await press(page,"开始游戏");
    await enterRoom(page,true);
    await press(page,"放大现场");
    const image=page.locator("[data-lens-image]");
    const zoom=()=>page.locator("dialog output").innerText();
    await page.waitForFunction(()=>document.querySelector("[data-lens-image]")?.clientWidth>0);
    await press(page,"放大");
    assert.equal(await zoom(),"150%");
    const frame=page.getByRole("group",{name:/拖动画面/});
    await frame.focus();
    await page.keyboard.press("=");
    assert.equal(await zoom(),"225%");
    const {x,y,width,height}=await frame.boundingBox();
    const cx=x+width/2,cy=y+height/2;
    const transform=()=>image.evaluate(node=>node.style.transform);
    const before=await transform();
    await page.mouse.move(cx,cy);
    await page.mouse.down();
    await page.mouse.move(cx+50,cy,{steps:4});
    await page.mouse.up();
    assert.notEqual(await transform(),before);
    await press(page,"还原全景");
    assert.equal(await zoom(),"100%");
    const cdp=await context.newCDPSession(page);
    await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:2});
    const touch=(type,d)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:d?
      [{id:1,x:cx-d,y:cy},{id:2,x:cx+d,y:cy}]:[]});
    await touch("touchStart",30);
    await touch("touchMove",75);
    await touch("touchEnd");
    assert.ok(parseInt(await zoom())>150);
    await page.setViewportSize({width:844,height:390});
    await press(page,"还原全景");
    assert.equal(await zoom(),"100%");
    await page.keyboard.press("Escape");
    await image.waitFor({state:"detached"});
    assert.equal(await page.locator("[data-clock-minutes]").getAttribute("data-clock-minutes"),"0");
    monitor.assertClean("scene lens");
  } finally {await browser.close();}
});

test("isolated debug saves, native music and locked voices", {timeout:120000},async()=>{
  const browser=await launchSmokeBrowser();
  try {
    const {page,monitor}=await newSession(browser,{width:390,height:844},false);
    await press(page,"游戏设置");
    const voiceSwitch=page.getByRole("switch",{name:/自动播放对白/});
    await voiceSwitch.click();
    await page.getByRole("switch",{name:/放大正文/}).click();
    await page.getByLabel("背景音乐").fill("68");
    await press(page,"完成");
    const settings=await load(page,pref);
    assert.deepEqual([settings.autoVoice,settings.musicVolume,settings.largeText],[false,68,true]);
    await page.waitForFunction(()=>window.__zhongyanE2eAudio.some(a=>a.loop&&!a.paused&&a.currentTime>0&&a.volume>0));
    await press(page,"静音");
    await page.waitForFunction(()=>window.__zhongyanE2eAudio.every(a=>!a.loop||a.paused||!a.volume||a.muted));
    await press(page,"开启声音");
    await page.waitForFunction(()=>window.__zhongyanE2eAudio.some(a=>a.loop&&!a.paused&&a.currentTime>0&&a.volume>0));
    assert.equal(CHARACTER_VOICE_PROFILES.qixia.gender,"男");
    assert.match(CHARACTER_VOICE_PROFILES.tiantian.timbre,/甜美/);
    assert.match(CHARACTER_VOICE_PROFILES.qiao.timbre,/香港/);
    for(const person of CHAPTER_ONE_STORY_IDS) {
      assert.equal(VOICE_ASSETS[person+":followUp"].speakerId,"qixia");
      assert.equal(VOICE_ASSETS[person+":testimony"].voiceVersion,CHARACTER_VOICE_PROFILES[person].voiceVersion);
    }
    const mainProgress=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith("zhongyan:") && !k.includes("preferences"))));
    await press(page,"开始游戏");
    await enterRoom(page,true);
    await by(page,"room-clue-id","wall-grid").click();
    await press(page,"记下线索 · 1 分钟");
    await page.goto(BASE_URL.href);
    const saved=await mainProgress();
    assert.equal(JSON.parse(saved[save1]).state.minutesUsed,1);
    await jump(page,1);
    await enterRoom(page,true);
    for(const person of ["tiantian","qiao","qixia"]) {
      await by(page,"seat-id",person).click();
      await by(page,"ch1-witness-focus",person).waitFor();
      await assertFixedVoicePlayback(page,{asset:VOICE_ASSETS[person+":testimony"],button:page.locator("dialog footer .zy-voice"),idleText:"播放证词",label:person});
      await press(page,"记录证词 · 1 分钟");
      const challenge=challengeForStory(person);
      await by(page,"quote",challenge.options.indexOf(challenge.answer)).click();
      await page.locator("dialog [data-question-confirm]").click();
      await assertFixedVoicePlayback(page,{asset:VOICE_ASSETS[person+":followUp"],button:page.locator("dialog article .zy-voice"),idleText:person==="qixia"?"回听反思":"重播齐夏追问",label:"Qi Xia → "+person});
      await page.keyboard.press("Escape");
    }
    await page.goto(BASE_URL.href);
    await jump(page,2);
    await restoreScene(page,2,"c2-f");
    await assertFixedVoicePlayback(page,{asset:chapterTwoVoiceAsset("c02-qixia-005"),button:page.locator(".zy-voice"),label:"Qi Xia in the shaft"});
    await press(page,"下一句对白");
    await press(page,"下一句对白");
    await assertFixedVoicePlayback(page,{asset:chapterTwoVoiceAsset("c02-renshe-001"),button:page.locator(".zy-voice"),label:"Human Snake"});
    await page.goto(BASE_URL.href);
    await jump(page,9);
    const line=storyChapterSpec(9).scenes[0].dialogue[0];
    await assertFixedVoicePlayback(page,{asset:storyVoiceAsset(line.id),button:page.locator(".zy-voice"),label:line.id});
    assert.deepEqual(await mainProgress(),saved,"trial rewrote normal progress");
    await page.goto(BASE_URL.href);
    await page.getByRole("button",{name:/继续游戏/}).first().click();
    await page.locator("[data-clock-minutes='1']").waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.text),"large");
    monitor.assertClean("voice and test isolation");
  } finally { await browser.close(); }
});

async function checkWorkbench(page,label){
  const problems=await page.evaluate(()=>{
    const issues=[];
    const nodes=sel=>[...document.querySelectorAll(sel)];
    for(const el of nodes("dialog, .zy-modal-content, [data-workbench], [data-move], [data-move] > div, [data-move] > div > div, [data-step], dialog header, dialog footer")) {
      if(el.scrollWidth>el.clientWidth+2 && el.clientWidth>0) issues.push("clipped "+el.tagName+" "+el.clientWidth+"/"+el.scrollWidth);
    }
    const footer=document.querySelector("dialog footer");
    if(footer && (footer.getBoundingClientRect().bottom>innerHeight+1||footer.offsetHeight>innerHeight*.41))issues.push("footer");
    const area=document.querySelector("dialog .zy-modal-content");
    if(area && area.clientHeight<Math.min(115,innerHeight*.28))issues.push("short scrollport");
    const buttons=nodes("dialog [data-move] button, dialog input, dialog [data-step], dialog button[aria-expanded], dialog footer button").filter(e=>e.clientWidth);
    for(const [i,el] of buttons.entries()){
      const r=el.getBoundingClientRect();
      if(r.left<-1||r.right>innerWidth+1)issues.push("offscreen "+el.textContent);
      for(const b of buttons.slice(i+1)){
        if(el.closest("footer")!==b.closest("footer"))continue;
        const t=b.getBoundingClientRect();
        if(Math.min(r.right,t.right)-Math.max(r.left,t.left)>2 && Math.min(r.bottom,t.bottom)-Math.max(r.top,t.top)>2)
          issues.push("overlap "+el.textContent+" / "+b.textContent);
      }
    }
    return issues;
  });
  assert.deepEqual(problems,[],label);
}

test("workbenches: first actions visible on small phones and laptops, directions match the bowls", {timeout:60000},async()=>{
  const browser=await launchSmokeBrowser();
  try {
    const {page,monitor}=await newSession(browser);
    await jump(page,7);
    for(const [n,id] of [[7,"c7-optimal-split"],[4,"c4-rules"],[5,"c5-final"],[9,"c9-double-lock-relay"],[10,"c10-li-debt"],[11,"c11-empty-home"]]){
      await restoreScene(page,n,storyChapterSpec(n).scenes.find(s=>s.id===id));
      await investigate(page,id);
      if(n===4 || n===10){
        await by(page,"choice",n===4?"tiantian":"xuan-treatment").click();
        await by(page,"confirm",false).click();
      }
      for (const [width,height] of [[1280,720],[390,844],[320,568]]) {
        await page.setViewportSize({width,height});
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
        await checkWorkbench(page,id+" / "+width);
        const hidden=await page.locator(".zy-modal-content").evaluate(el=>{
          const box=el.getBoundingClientRect();
          return Array.from(el.querySelectorAll("[data-move] :is(input,button)")).filter(b=>{
            const rect=b.getBoundingClientRect();
            return rect.width && (rect.top<box.top-1 || rect.bottom>box.bottom+1);
          }).map(b=>b.getAttribute("aria-label")||b.innerText);
        });
        assert.deepEqual(hidden,[],id+" / "+width+" controls behind footer");
      }
      if(n===7){
        const range=page.getByLabel("左碗黑子");
        await press(page,"黑子移到左碗");
        assert.equal(await range.inputValue(),"26");
        await press(page,"黑子移到右碗");
        assert.equal(await range.inputValue(),"25");
        const rect=await range.boundingBox();
        await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
        await page.mouse.down();
        await page.mouse.move(rect.x+rect.width/4,rect.y+rect.height/2,{steps:6});
        await page.mouse.up();
        assert.ok(Number(await range.inputValue())>25,"dragging left should put more stones on the left");
        await press(page,"线索");
        await press(page,"合上");
        await shot(page,"qa-split-phone");
      }
      monitor.assertClean(id);
    }
  } finally {await browser.close();}
});

test("fatal choices, pressure, partial boards, retry and one-shot cinematics", {timeout:120000},async()=>{
  const browser=await launchSmokeBrowser();
  try {
    const {page,monitor}=await newSession(browser,{width:390,height:844},false);
    await jump(page,3);
    const trial=chapter=>page.evaluate(([key,id])=>JSON.parse(sessionStorage.getItem(key)).chapters[id],[STORY_SAVE_KEY,chapter]);
    const scene=async(chapter,id)=>{
      await restoreScene(page,chapter,storyChapterSpec(chapter).scenes.find(s=>s.id===id));
      await investigate(page,id);
    };
    const confirm=()=>by(page,"confirm",true).click();
    const retry=async chapter=>{
      await by(page,"ending","death").waitFor();
      assert.ok((await trial(chapter)).status.reason);
      await press(page,"回到检查点");
      await page.locator("[data-scene-id]").waitFor();
      assert.equal((await trial(chapter)).pressure,0);
    };
    await investigate(page,"c3-store");
    await by(page,"tool","door").click();
    await confirm();
    await retry(3);
    await investigate(page,"c3-store");
    await by(page,"tool","leave").click();
    await confirm();
    await exact(page,"请先调整").waitFor();
    assert.ok(await exact(page,"请先调整").isDisabled());
    assert.equal((await trial(3)).pressure,1);
    assert.ok((await trial(3)).errors[0].message);
    await by(page,"tool","hook").click();
    await page.reload();
    await pin(page,"c3-store").waitFor();
    await by(page,"scene-action","c3-store").click();
    assert.ok(await by(page,"tool","hook").isDisabled());
    assert.ok(await by(page,"confirm",false).isDisabled());
    await by(page,"tool","pay").click();
    await confirm();
    await by(page,"animation","c3-hook-trade").waitFor();
    await press(page,"跳过动画");
    await press(page,"重看动画");
    await press(page,"结束重看");
    await pin(page,"c3-store").waitFor();
    const state=await trial(3);
    assert.deepEqual(state.solvedSceneIds,["c3-store"]);
    assert.equal(state.pressure,1);
    assert.equal(state.daoLedger.qixiaParty,3);

    await scene(4,"c4-rules");
    await by(page,"choice","tiantian").click();
    await by(page,"confirm",false).click();
    const act=id=>by(page,"tile",id).click();
    await act("slow");
    await confirm();
    await exact(page,"请先调整").waitFor();
    assert.match((await trial(4)).errors[0].message,/上百个/);
    await press(page,"重摆");
    assert.equal(await by(page,"tile","cans").count(),0);
    await act("scatter");
    await by(page,"warehouse",2).waitFor();
    await act("dark");
    await by(page,"blackout",true).waitFor();
    await page.reload();
    await by(page,"scene-action","c4-rules").click();
    await by(page,"blackout",true).waitFor();
    await page.waitForTimeout(500);
    await shot(page,"qa-warehouse-dark");
    await act("cans");
    await by(page,"warehouse",0).waitFor();
    assert.equal((await trial(4)).answers.method,"scatter-dark-cans");
    await confirm();
    await by(page,"animation","c4-warehouse-dark").waitFor();
    await press(page,"跳过动画");
    assert.equal((await trial(4)).pressure,1);

    await scene(7,"c7-optimal-split");
    const black=page.getByLabel("左碗黑子");
    await black.fill("2");
    await page.getByLabel("左碗白子").fill("0");
    await by(page,"confirm",false).click();
    await page.getByLabel("胜率分子").fill("74");
    await page.getByLabel("胜率分母").fill("99");
    await confirm();
    await exact(page,"请先调整").waitFor();
    assert.ok(await exact(page,"请先调整").isDisabled());
    const before=await trial(7);
    assert.ok(before.lastRejection);
    assert.match(before.errors[0].message,/碗|黑|子/);
    await black.fill("3");
    assert.equal((await trial(7)).pieces.probability,undefined);
    await by(page,"confirm",false).click();
    assert.equal(await page.getByLabel("胜率分子").inputValue(),"");
    await page.getByLabel("胜率分子").fill("74");
    await page.getByLabel("胜率分母").fill("99");
    await confirm();
    await exact(page,"请先调整").waitFor();
    assert.equal((await trial(7)).pressure,before.pressure+2);

    await scene(8,"c8-empty-mask");
    assert.equal(await page.locator("[data-stage-prop-id]").count(),1);
    await by(page,"choice","hide").click();
    await confirm();
    await press(page,"跳过动画");
    await pin(page,"c8-empty-mask").waitFor();
    assert.equal(await page.locator("[data-stage-prop-id]").count(),0);

    await scene(9,"c9-double-lock-relay");
    await by(page,"relay","wait").click();
    await confirm();
    await retry(9);
    await scene(9,"c9-double-lock-relay");
    for (const action of ["lock","send"]) await by(page,"relay",action).click();
    await page.reload();
    await by(page,"scene-action","c9-double-lock-relay").click();
    for (const action of ["key","send","key","open"]) await by(page,"relay",action).click();
    await confirm();
    await press(page,"跳过动画");
    await pin(page,"c9-double-lock-relay").waitFor();
    assert.ok((await trial(9)).solvedSceneIds.includes("c9-double-lock-relay"));

    await scene(11,"c11-two-medicines");
    await by(page,"operation","draw").click();
    await by(page,"confirm",false).click();
    await page.getByLabel("分装",{exact:true}).fill("10");
    await confirm();
    await exact(page,"请先调整").waitFor();
    await by(page,"operation","shape").click();
    await confirm();
    await retry(11);
    monitor.assertClean("mistakes and recovery");
  } finally { await browser.close(); }
});

test("dramatic beats: four questions, two actual voices, one shot and responsive party montages", {timeout:140000},async()=>{
  const browser=await launchSmokeBrowser();
  try {
    const {page,monitor}=await newSession(browser,{width:390,height:844},false);
    await jump(page,7);
    const scene=storyChapterSpec(7).scenes.at(-1);
    await restoreScene(page,7,scene);
    await investigate(page,scene.id);
    const hear=part=>page.waitForFunction(part=>window.__zhongyanE2eAudio.some(a=>a.src.includes(part)&&a.currentTime>0&&!a.paused),part);
    await by(page,"ask",1).click();
    await hear("c07-pig-004");
    await by(page,"ask",2).click();
    await page.reload();
    await by(page,"scene-action",scene.id).click();
    await by(page,"ask",3).click();
    await by(page,"ask",4).click();
    await by(page,"avoid","H").click();
    await by(page,"avoid","T").click();
    await by(page,"confirm",true).click();
    await exact(page,"请先调整").waitFor();
    await by(page,"avoid","L").click();
    await by(page,"confirm",true).click();
    await hear("c07-qixia-007");
    await shot(page,"shot-last-question");
    await hear("c07-pig-005");
    await shot(page,"shot-last-answer");
    await by(page,"beat",2).waitFor();
    await pin(page,scene.id).waitFor();
    const heard=await page.evaluate(()=>window.__zhongyanE2eAudio.map(a=>a.src.split("/").at(-1)));
    assert.equal(heard.filter(s=>s.includes("c07-pig-004")).length,0,"the earlier interview should not autoplay again after reload");
    assert.deepEqual(heard.filter(s=>s.startsWith("c07-")).map(s=>s.split(".")[0]),["c07-qixia-007","c07-pig-005"]);
    await press(page,"重看动画");
    await press(page,"结束重看");
    await pin(page,scene.id).waitFor();
    for (const [chapter,id] of [
      [3,"c3-split"],[4,"c4-rules"],[4,"c4-deduction"],[5,"c5-entry"],[5,"c5-final"],
      [6,"c6-different-years"],[6,"c6-bell-trap"],[7,"c7-optimal-split"],[8,"c8-empty-mask"],[8,"c8-bell-anomaly"],
      [9,"c9-identity-cards"],[9,"c9-double-lock-relay"],[11,"c11-secret-card"],[11,"c11-new-team"],
    ]){
      const scene=storyChapterSpec(chapter).scenes.find(s=>s.id===id);
      const width=[3,9,11].includes(chapter) ? 320 : 1366;
      await page.setViewportSize({width,height:width===320 ? 568 : 768});
      await restoreScene(page,chapter,scene);
      await investigate(page,id);
      const steps=movesFor(scene,scene.puzzle);
      for (const [i,step] of steps.entries()){
        await move(page,step);
        await checkWorkbench(page,id+" / "+step.id);
        await by(page,"confirm",i===steps.length-1).click();
      }
      const film=by(page,"animation",scene.animationId);
      await film.waitFor();
      await page.waitForTimeout(id==="c8-empty-mask" ? 380 : 1050);
      await shot(page,"shot-"+id);
      for(const [w,h] of [[320,568],[1366,768],[844,390]]){
        if(!await film.isVisible()) break;
        await page.setViewportSize({width:w,height:h});
        const clashes=await page.evaluate(animation=>{
          const node=document.querySelector('[data-animation="'+animation+'"]');
          if (!node) return [];
          const footer=node.querySelector("button").getBoundingClientRect();
          return Array.from(node.querySelectorAll("figure")).flatMap(el=>{
            const img=el.querySelector("img");
            const r=img.getBoundingClientRect(),t=el.querySelector("figcaption").getBoundingClientRect();
            return r.width<2 || r.height<2 || getComputedStyle(img).objectFit!=="contain" ||
              r.right>innerWidth+1 || r.top<0 || t.bottom>footer.top+1 ? [img.alt] : [];
          });
        },scene.animationId);
        assert.deepEqual(clashes,[],id+" cut off portraits at "+w);
      }
      await pin(page,id).waitFor();
    }
    monitor.assertClean("montages and dialogue");
  } finally { await browser.close(); }
});

test("crossed-out lines, a voluntary return and the three objects: errors survive a reload", {timeout:90000}, async()=>{
  const browser=await launchSmokeBrowser();
  try {
    const {page,monitor}=await newSession(browser,{width:320,height:568});
    const trial=chapter=>page.evaluate(([key,id])=>JSON.parse(sessionStorage.getItem(key)).chapters[id],[STORY_SAVE_KEY,chapter]);
    const enter=async(chapter,id)=>{
      await restoreScene(page,chapter,storyChapterSpec(chapter).scenes.find(s=>s.id===id));
      await investigate(page,id);
    };
    const done=id=>pin(page,id).and(page.locator("[data-done=true]")).waitFor();
    const resume=async id=>{
      await page.reload();
      await pin(page,id).waitFor();
      await by(page,"scene-action",id).click();
    };
    const confirm=()=>by(page,"confirm",true).click();
    await enter(6,"c6-return-store");
    await by(page,"scrap",0).click();
    await confirm();
    await by(page,"scrap",3).and(page.locator("[data-miss=true]")).waitFor();
    await resume("c6-return-store");
    assert.ok(await exact(page,"请先调整").isDisabled());
    assert.equal(await by(page,"scrap",0).getAttribute("aria-pressed"),"true");
    assert.equal(await by(page,"scrap",3).getAttribute("data-miss"),"true");
    await by(page,"scrap",3).click();
    await confirm();
    await done("c6-return-store");

    await enter(5,"c5-harvest");
    assert.equal((await trial(5)).daoLedger.qixiaParty,115);
    await by(page,"choice","old-lu").click();
    await confirm();
    await exact(page,"请先调整").waitFor();
    assert.equal((await trial(5)).pressure,0);
    assert.equal((await trial(5)).daoLedger.qixiaParty,115);
    await by(page,"choice","little-glasses").click();
    await confirm();
    await done("c5-harvest");
    assert.equal((await trial(5)).daoLedger.qixiaParty,96);

    await enter(11,"c11-empty-home");
    await by(page,"trace",2).click();
    await by(page,"trace",1).click();
    assert.ok(await by(page,"confirm",false).isDisabled());
    await resume("c11-empty-home");
    assert.equal(await by(page,"trace",2).getAttribute("data-seen"),"true");
    await by(page,"trace",0).click();
    await by(page,"trace",1).click();
    await confirm();
    await exact(page,"请先调整").waitFor();
    assert.match((await trial(11)).errors[0].message,/空号/);
    await by(page,"trace",2).click();
    await confirm();
    await done("c11-empty-home");
    monitor.assertClean("saved corrections");
  } finally {await browser.close();}
});

test("tally and continuous dialogue: natural endings advance but pressing stop does not", {timeout:60000}, async()=>{
  const browser=await launchSmokeBrowser();
  try {
    const {page,monitor}=await newSession(browser,{width:390,height:844},false);
    const identity=chapterOneReducer(initialChapterOneState(),{type:"REVEAL_IDENTITY"});
    const done=completeChapterOneForTests(chapterOneReducer(identity,{type:"ENTER_ROOM"}));
    const vote=chapterOneReducer(done,{type:"OPEN_VOTE"});
    await page.evaluate(([key,state])=>sessionStorage.setItem(key,JSON.stringify({version:1,state})),[save1,vote]);
    await page.goto(new URL(chapterRoute("/chapter/1?trial=1"),BASE_URL).href);
    await by(page,"ballot-target-id","renyang").click();
    await press(page,"确认落笔");
    await page.locator("[data-ch1-tally]").waitFor();
    await page.waitForTimeout(2340);
    await shot(page,"qa-ballots");
    await by(page,"ch1-outcome","success").waitFor();
    await page.goto(BASE_URL.href);
    await jump(page,4);
    const playing=part=>page.waitForFunction(part=>window.__zhongyanE2eAudio.some(
      a=>a.src.includes(part)&&!a.paused&&a.currentTime>0),part,{timeout:13000});
    await playing("c04-rat-001");
    await playing("c04-tiantian-001");
    await press(page,"停止播放");
    await page.waitForTimeout(510);
    assert.equal(await page.evaluate(()=>window.__zhongyanE2eAudio.some(a=>a.src.includes("c03-qiao-001"))),false);
    monitor.assertClean("tally and dialogue queue");
  } finally {await browser.close();}
});

test("quota recovery: failure while writing, on-screen retry, portrait delivery and resume", {timeout:60000},async()=>{
  const browser=await launchSmokeBrowser();
  try {
    const {page,monitor}=await newSession(browser,{width:390,height:844});
    const simulateFullStorage=key=>{
      const write=Storage.prototype.setItem;
      window.blockSave=true;
      Storage.prototype.setItem=function (k,v) {
        if (window.blockSave && this===localStorage && k===key) throw new DOMException("Storage full","QuotaExceededError");
        return write.call(this,k,v);
      };
    };
    // Hash routes in the portable edition reuse the already open document.
    if(portable) await page.evaluate(simulateFullStorage,save1);
    else await page.addInitScript(simulateFullStorage,save1);
    await press(page,"开始游戏");
    await enterRoom(page,true);
    const clue=CHAPTER_ONE_ROOM_CLUE_IDS.find(id=>id!=="identity");
    await by(page,"room-clue-id",clue).click();
    await press(page,"记下线索 · 1 分钟");
    const portraits=await page.locator("[data-seat-id] img").evaluateAll(async imgs=>{
      await Promise.all(imgs.map(img=>img.decode()));
      return imgs.map(img=>img.currentSrc);
    });
    assert.equal(portraits.length,9);
    assert.ok(portraits.every(src=>src.includes("/art/display/") && src.endsWith("-s.webp")));
    assert.equal(await load(page,save1),null);
    await press(page,"游戏菜单");
    await press(page,"重试存档");
    await page.getByText(/存档仍未写入/).waitFor();
    await page.evaluate(()=>{window.blockSave=false;});
    await press(page,"重试存档");
    await exact(page,"重试存档").waitFor({state:"hidden"});
    assert.equal((await load(page,save1)).state.minutesUsed,1);
    await press(page,"继续游戏");
    await by(page,"seat-id","tiantian").click();
    const full=page.locator('dialog img[alt="甜甜"]');
    await full.waitFor();
    await full.evaluate(img=>img.decode());
    assert.match(await full.getAttribute("src"),/display\/tiantian-v2\.webp$/);
    await page.goto(BASE_URL.href);
    await press(page,"继续游戏");
    await page.locator("[data-ch1-table-scene]").waitFor();
    assert.equal(await page.locator("[data-clock-minutes]").getAttribute("data-clock-minutes"),"1");
    monitor.assertClean("storage retry");
  } finally { await browser.close(); }
});
