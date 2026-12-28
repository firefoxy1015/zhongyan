import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

import { storyChapterSpec } from "../app/lib/story-chapters/canon.ts";
import { chapterPath, prepareTestChapter, readJourney } from "../app/lib/journey.ts";
import { STORY_CHAPTER_IDS } from "../app/lib/story-chapters/types.ts";

async function render(path = "/", env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    env,
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the solo liar investigation entry", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>十日终焉：单机剧情 RPG<\/title>/i);
  assert.match(html, /开始游戏/);
  assert.match(html, /章节目录/);
  assert.match(html, /游戏设置/);
  assert.match(html, /inscription-v1.webp/);
  assert.match(html, /开启声音/);
  assert.doesNotMatch(html, /你的身份|有且只有一个说谎者/);
  assert.doesNotMatch(html, /创建\s*\/\s*加入真人房/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Building your site/i);
});

test("online room is retained but not promoted by the solo entry", async () => {
  const response = await render("/room");
  assert.equal(response.status, 200);
});

test("self-hosted solo entry renders without Cloudflare bindings", async () => {
  const response = await render("/", undefined);
  assert.equal(response.status, 200);
});

test("keeps a clearly warned chapter debug portal on the homepage", async () => {
  const response = await render("/");
  assert.equal(response.status, 200);
  const html = await response.text();
  const pageSource = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");

  assert.match(html, /测试人员调试入口/);
  assert.match(html, /普通用户请勿点击/);
  assert.doesNotMatch(html, /直接进入第一章/);
  assert.match(pageSource, /prepareTestChapter\(gameStorage\(true\), id\)/);
  assert.match(pageSource, /chapterPath\(id, true, true\)/);
  const entries = new Map();
  const trial = {getItem:k=>entries.get(k) ?? null, setItem:(k,v)=>entries.set(k,v)};
  prepareTestChapter(trial, 11);
  assert.equal(readJourney(trial).unlocked.includes(11), true);
  assert.equal(readJourney({getItem:()=>null}).unlocked.includes(11), false);
});

test("server-renders both opening chapters without unearned identity or spoilers", async () => {
  for (const id of [1,2]) {
    const response = await render("/chapter/"+id);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /返回终焉之地/);
    assert.doesNotMatch(html, /你的身份|九张白纸，一个名字/);
  }
});

test("server-renders chapters three through eleven before local saves hydrate", async () => {
  for (const id of STORY_CHAPTER_IDS) {
    const response = await render("/chapter/"+id);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /返回终焉之地/);
  }
});

test("chapter completion links start the next chapter with the correct save scope", async () => {
  for (let chapter=2;chapter<=11;chapter++) {
    assert.equal(chapterPath(chapter,true,false),"/chapter/"+chapter+"?fresh=1");
    assert.equal(chapterPath(chapter,true,true),"/chapter/"+chapter+"?fresh=1&trial=1");
    assert.equal(chapterPath(chapter,false,false),"/chapter/"+chapter);
  }
  for (const id of STORY_CHAPTER_IDS) assert.equal(storyChapterSpec(id).nextChapterId, id===11 ? undefined : id+1);
  const response = await render("/chapter/3?fresh=1");
  assert.equal(response.status, 200);
  assert.match(await response.text(), /返回终焉之地/);
  const source = await readFile(new URL("../app/game/Adventure.tsx",import.meta.url),"utf8");
  assert.match(source,/chapterPath\(next,true,stage\.trial\)/);
});

test("shared story UI explains risk, distinguishes Dao accounts, and locks early animation skips", async () => {
  const source = await readFile(new URL("../app/chapter/StoryChapterGame.tsx", import.meta.url), "utf8");
  const surface = await readFile(new URL("../app/game/Adventure.tsx", import.meta.url), "utf8");
  assert.match(source, /先查看现场发光的标记/);
  assert.match(source, /一般失误会标出冲突和原因/);
  assert.match(source, /到达上限会死亡/);
  assert.match(source, /state\.daoLedger/);
  for (const name of ["liZhang","oldLu","qixiaParty","interviewGroup","rewardBag","burned"]) assert.ok(source.includes(name));
  assert.match(surface, /data-portrait-count/);
  assert.match(surface, /data-portrait-index/);
  assert.match(source, /<StoryChapterSession key=\{chapterId\}/);
  const cinematic = await readFile(new URL("../app/chapter/StoryCinematic.tsx", import.meta.url), "utf8");
  assert.match(source, /<StoryCinematic/);
  assert.match(cinematic, /animation\.skippableAfterMs/);
  assert.match(cinematic, /disabled=\{!canSkip\}/);
});

test("ships the full first-trial visual set", async () => {
  await assert.rejects(access(new URL("../app/_sites-preview/SkeletonPreview.tsx", import.meta.url)));
  await access(new URL("../content/official-visual-reference.json", import.meta.url));
  await access(new URL("../content/visual-asset-manifest.json", import.meta.url));

  const assets = [
    "interview-room-v1.png",
    "liar-tableau-v1.png",
    "qixia-v1.png",
    "tiantian-v2.png",
    "qiaojiajin-v1.png",
    "xiaoran-v1.png",
    "zhaohaibo-v1.png",
    "hanyimo-v1.png",
    "zhangchenze-v1.png",
    "lishangwu-v1.png",
    "linqin-v1.png",
    "renyang-v1.png",
  ];

  await Promise.all(assets.map((asset) => access(new URL(`../public/art/${asset}`, import.meta.url))));

  const pageSource = await readFile(new URL("../app/chapter/1/ChapterOneGame.tsx", import.meta.url), "utf8");
  const chapterCss = await readFile(new URL("../app/chapter/1/chapter-one.module.css", import.meta.url), "utf8");
  const voiceProfiles = await readFile(new URL("../app/lib/testimony-speech.ts", import.meta.url), "utf8");

  assert.match(pageSource, /loading="eager"/);
  assert.match(pageSource, /height=\{voice\.portraitHeight\}/);
  assert.match(pageSource, /width=\{voice\.portraitWidth\}/);
  assert.match(chapterCss, /\.portrait\s*\{[^}]*height:clamp/);
  const portraitImageBlock = chapterCss.match(/\.portrait img\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(portraitImageBlock, /object-fit:\s*contain;/);
  assert.match(portraitImageBlock, /object-position:\s*center top/);
  assert.doesNotMatch(portraitImageBlock, /(?:^|\n)\s*height:\s*0;/);
  assert.equal((voiceProfiles.match(/portraitWidth:/g) ?? []).length, 9);
  assert.equal((voiceProfiles.match(/portraitHeight:/g) ?? []).length, 9);
});

test("explains the tabletop investigation order and action costs before play", async () => {
  const [pageSource, chapterCss] = await Promise.all([
    readFile(new URL("../app/chapter/1/ChapterOneGame.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/chapter/1/chapter-one.module.css", import.meta.url), "utf8"),
  ]);

  assert.match(pageSource, /记下六处线索/);
  assert.match(pageSource, /点选九个席位，记录证词/);
  assert.match(pageSource, /在草稿上点选空位，再点手牌/);
  assert.match(pageSource, /完成四页推演后在纸上写下一个名字/);
  assert.match(pageSource, /错问用时 3 分钟/);
  assert.match(pageSource, /推演错误用时 4 分钟并标出错处/);
  assert.match(pageSource, /座钟到一点即死/);
  assert.match(chapterCss, /\.slot\[data-invalid=true\]/);
});
