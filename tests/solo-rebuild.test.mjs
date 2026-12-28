import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { texture } from "../app/game/art.ts";
import { CHAPTER_ONE_STORY_IDS, challengeForStory, storyById } from "../app/lib/chapter-one/canon.ts";
import { transcript } from "../app/lib/chapter-one/interrogation.ts";
import { marginalia } from "../app/lib/chapter-one/marginalia.ts";
import { CHAPTER_ONE_DRAFT_SPECS } from "../app/lib/chapter-one/canon.ts";
import { guardedBook, chapterPath, prepareTestChapter, readJourney, rememberChapter, JOURNEY_KEY } from "../app/lib/journey.ts";
import { createEmptySoloSave, markChapterOneComplete, prepareChapterTwoEntry, parseSoloSave, SOLO_SAVE_KEY } from "../app/lib/chapter-two/save.ts";
import { STORY_SAVE_KEY, createEmptyStorySave } from "../app/lib/story-chapters/save.ts";
import { STORY_CHAPTERS, STORY_PORTRAITS } from "../app/lib/story-chapters/canon.ts";
import { DIRECTIONS, findings } from "../app/lib/story-chapters/direction.ts";
import { arrangementKey, bowlOdds, restorePieces, movePiece, outside } from "../app/lib/story-chapters/boards.ts";
import { inspectRelay, relayAnswers } from "../app/lib/story-chapters/relay.ts";
import { scraps, mistakes } from "../app/lib/story-chapters/scraps.ts";
import { answerErrors } from "../app/lib/story-chapters/engine.ts";
import { movesFor, deal } from "../app/chapter/table/layout.ts";

const all = Object.values(STORY_CHAPTERS).flatMap(c => c.scenes);
const scene = id => all.find(s => s.id === id);
const readPublic = path => readFile(new URL("../public" + path, import.meta.url));
const hash = buffer => createHash("sha256").update(buffer).digest("hex");

function memory() {
  const book = new Map();
  return {
    getItem: key => book.get(key) ?? null,
    setItem: (key, value) => book.set(key, value),
    removeItem: key => book.delete(key),
  };
}

test("every draft slot has a specific note, and no note prints the room dimensions",()=>{
  const slots=Object.values(CHAPTER_ONE_DRAFT_SPECS).flatMap(p=>p.slots);
  assert.deepEqual(Object.keys(marginalia).sort(),slots.map(s=>s.id).sort());
  assert.equal(new Set(Object.values(marginalia)).size,slots.length);
  for(const hint of Object.values(marginalia)) assert.doesNotMatch(hint,/[三四34][米格]|4\s*×\s*4/);
});

test("all 27 challenge marks are verbatim, non-overlapping and preserve v1 bindings and recorded lines", () => {
  for (const id of CHAPTER_ONE_STORY_IDS) {
    const {spans, rest} = transcript(id);
    const challenge = challengeForStory(id);
    assert.equal(spans.map(s=>s.before+s.phrase).join("")+rest, storyById(id).testimony, id);
    assert.equal(spans.length, 3);
    assert.ok(spans.every(mark=>mark.start>=0));
    assert.deepEqual(spans.filter(s=>!s.reason).map(s=>s.option), [challenge.answer]);
    assert.equal(new Set(spans.map(s=>s.option)).size, 3);
  }
});

test("trial and live routes use different stores; old v2 progress and v3 chapters coexist", () => {
  const main = memory(), trial = memory();
  assert.equal(chapterPath(8, true, true), "/chapter/8?fresh=1&trial=1");
  assert.equal(chapterPath(8, false, false), "/chapter/8");
  prepareTestChapter(trial, 8);
  assert.equal(trial.getItem(SOLO_SAVE_KEY), null);
  assert.equal(readJourney(trial).resume, 8);
  assert.deepEqual(readJourney(main).unlocked, [1]);
  assert.equal(readJourney(main).started, false);
  markChapterOneComplete(main);
  prepareChapterTwoEntry(main, true);
  assert.equal(readJourney(main).resume, 2);
  main.setItem(STORY_SAVE_KEY, JSON.stringify({...createEmptyStorySave(),completedChapters:[2,3,5,8]}));
  assert.deepEqual(readJourney(main).unlocked, [1,2,3,4]);
  assert.deepEqual(readJourney(main).completed, [1,2,3]);
  rememberChapter(main, 8);
  assert.equal(main.getItem(JOURNEY_KEY), "8");
  assert.equal(readJourney(main).resume, 2);
  main.setItem(STORY_SAVE_KEY, "{");
  assert.equal(readJourney(main).resume, 2);
});

test("legacy unlock persists but malformed chapter two subtrees are not mounted", () => {
  const book = memory();
  markChapterOneComplete(book);
  const good = prepareChapterTwoEntry(book, false);
  const envelope = { ...createEmptySoloSave(), completedChapters:[1], chapterTwo:good };
  assert.equal(parseSoloSave(envelope).chapterTwo.scene, good.scene);
  for (const patch of [
    {status:{kind:"animating",animationId:"typo"}}, {status:{kind:"complete"}},
    {dangerTicks:-1}, {yesNo:{branches:[]}}, {characterStates:{}}, {history:[null]},
    {hometown:{...good.hometown, placements:{rogue:"somewhere"}}}, {errors:[{foo:"bar"}]},
    {shield:{...good.shield, placements:{qixia:2}}}, {rescue:{...good.rescue, step:500}},
  ]) {
    const restored = parseSoloSave({...envelope, chapterTwo:{...good,...patch}});
    assert.equal(restored.chapterTwo, undefined, JSON.stringify(patch));
    assert.deepEqual(restored.completedChapters, [1]);
  }
});

test("storage quota: only the last unsaved value and deletions are retried, without rolling back saved keys", () => {
  const store = memory();
  store.setItem("second", "obsolete");
  let fault = true, alerts = 0;
  const book = guardedBook(() => {
    if (fault) throw new Error("storage unavailable");
    return store;
  }, () => { alerts++; });
  book.setItem("first", "partial");
  book.setItem("first", "ready");
  book.removeItem("second");
  assert.equal(book.getItem("first"), "ready");
  assert.equal(book.getItem("second"), null);
  assert.equal(book.flush(), false);
  assert.ok(alerts);
  assert.equal(store.getItem("first"), null);
  fault = false;
  assert.equal(book.flush(), true);
  assert.equal(store.getItem("first"), "ready");
  assert.equal(store.getItem("second"), null);
  store.setItem("first", "from another tab");
  assert.equal(book.flush(), true);
  assert.equal(book.getItem("first"), "from another tab");
});

test("the direction sheet covers all 71 stages and each move deals the complete field exactly once", async () => {
  assert.equal(all.length, 71);
  assert.deepEqual(Object.keys(DIRECTIONS).sort(), all.map(s => s.id).sort());
  let total = 0;
  for (const s of all) {
    const plan = DIRECTIONS[s.id];
    assert.ok(plan.title && plan.place && plan.opening && plan.verb, s.id);
    assert.equal(plan.focus.length, s.observations.length, s.id);
    assert.ok(plan.first.every(i => s.dialogue[i]), s.id);
    assert.equal(plan.first.length, new Set(plan.first).size);
    if (plan.image) assert.ok((await readPublic(plan.image)).length > 10000);
    for (const spot of findings(s)) {
      assert.ok(spot.name && spot.text && spot.x >= 0 && spot.x <= 100 && spot.y >= 0 && spot.y <= 100, s.id);
    }
    if (!s.puzzle) continue;
    const steps = movesFor(s, s.puzzle);
    assert.equal(new Set(steps.map(x => x.id)).size, steps.length);
    assert.deepEqual(steps.flatMap(x => x.fields), s.puzzle.fields, s.id);
    for (const field of s.puzzle.fields) {
      const hand = deal(field);
      assert.deepEqual(hand, deal({...field, correctValue:"not-used-for-order"}));
      assert.equal(hand.length, field.options.length);
      assert.equal(hand.filter(o => o.value === field.correctValue).length, 1);
    }
    total += steps.length;
  }
  assert.equal(total, 134);
});

test("the shirt cannot be kept before inspecting all three objects, in any order",()=>{
  const room=scene("c11-empty-home");
  const trace=raw=>movePiece(room,"home-conclusion",raw)?.answers;
  assert.equal(trace("0022"),undefined);
  assert.equal(trace("0123"),undefined);
  assert.equal(trace("01220"),undefined);
  for (const order of ["012","021","102","120","201","210"]) {
    for (let n=1;n<=3;n++) assert.deepEqual(trace(order.slice(0,n)),{});
    assert.equal(trace(order+"2")["home-conclusion"],"reality-suspect");
    for (const choice of ["0","1"]) {
      const value=order+choice;
      const errors=answerErrors({answers:trace(value),pieces:{"home-conclusion":value}},room);
      assert.equal(errors.length,1);
      assert.match(errors[0].message,choice==="0" ? /照片/ : /空号/);
    }
  }
});

test("spy seats, promises, the dragon's ledger and last group never accept incomplete or repeated placements",()=>{
  const at=(sceneId,id,value)=>movePiece(scene(sceneId),id,value)?.answers;
  assert.deepEqual(at("c9-spy-settlement","spy-slot","00"),{});
  assert.equal(at("c9-spy-settlement","spy-slot","11")["spy-slot"],"accept-both");
  assert.equal(at("c9-spy-settlement","spy-slot","01")["spy-slot"],"accept-jiang-drop-oldlu");
  assert.equal(at("c11-new-team","promises","22"),undefined);
  assert.deepEqual(at("c11-new-team","promises","2_"),{"li-condition":"qixia-help"});
  assert.deepEqual(at("c11-new-team","promises","20"),{"li-condition":"qixia-help","han-condition":"strategy-only"});
  assert.equal(at("c11-new-team","zhao-proposal","111")["zhao-proposal"],"nine-together");
  assert.equal(at("c11-new-team","zhao-proposal","110")["zhao-proposal"],outside);
  assert.deepEqual(at("c11-human-dragon","target","10,"),{});
  assert.equal(at("c11-human-dragon","target","10,3600").target,"ten-3600");
  for (const raw of ["10,36000","0,3600","10,٣","1e1,3600","10,3600,"]) {
    assert.equal(at("c11-human-dragon","target",raw),undefined);
  }
});

test("the local scene paintings have reproducible IDs and match the registered source bytes",async()=>{
  const manifest=JSON.parse(await readFile(new URL("../content/requiem-art.json",import.meta.url),"utf8"));
  const sources=new Set(manifest.files.map(x=>x.src));
  assert.equal(sources.size,manifest.files.length);
  assert.ok(sources.has("/art/requiem/stitch-v1.webp"));
  for(const asset of manifest.files) {
    const b=await readPublic(asset.src);
    assert.equal(b.toString("ascii",8,12),"WEBP");
    assert.equal(asset.bytes,b.length);
    assert.equal(asset.sha256,hash(b));
    assert.ok(asset.prompt.length>50);
  }
});

test("a partial physical move invalidates previous answers and an unknown or malformed move is ignored", () => {
  const store = scene("c3-store");
  const answers = {trade:"take-hook-pay-dao"};
  assert.deepEqual(restorePieces(store, {trade:"hook", stale:"1"}, answers), {trade:"hook"});
  assert.deepEqual(answers, {});
  assert.equal(movePiece(store, "trade", "hook,pay").answers.trade, "take-hook-pay-dao");
  assert.equal(movePiece(store, "trade", "pay,hook").answers.trade, outside);
  for (const input of ["hook,hook", "hook,pay,x", 42, false, {}, "x".repeat(85)]) {
    assert.equal(movePiece(store, "trade", input), undefined);
  }
  assert.equal(movePiece(store, "toString", "foo"), undefined);
  assert.equal(arrangementKey({pieces:{a:"b",c:"d"}, answers:{}}), arrangementKey({pieces:{c:"d",a:"b"}, answers:{}}));
  assert.notEqual(arrangementKey({pieces:{a:"b"}, answers:{a:outside}}), arrangementKey({pieces:{a:"c"}, answers:{a:outside}}));
});

test("all diary strikeouts reject unfounded claims and mark the exact line that needs work",()=>{
  assert.equal(scraps.length,10);
  for(const sheet of scraps){
    const s=scene(sheet.scene);
    const f=s.puzzle.fields.find(f=>f.id===sheet.field);
    assert.ok(f);
    const solution=sheet.lines.map(([,keep])=>Number(keep)).join("");
    assert.match(solution,/1/);
    assert.match(solution,/0/);
    const answers=Object.fromEntries(s.puzzle.fields.map(f=>[f.id,f.correctValue]));
    for(let i=0;i<2**solution.length;i++){
      const raw=i.toString(2).padStart(solution.length,"0");
      const placed=movePiece(s,sheet.field,raw);
      const misses=mistakes(sheet,raw);
      assert.equal(placed.answers[sheet.field],raw===solution ? f.correctValue : outside);
      const errors=answerErrors({answers:{...answers,...placed.answers},pieces:{[sheet.field]:raw}},s);
      assert.equal(errors.length,Number(misses.length>0));
      if (misses.length) assert.ok(errors[0].message.includes(misses[0].hint));
    }
    for (const raw of ["_", "bad", solution+"1", solution.slice(1)])assert.equal(movePiece(s,sheet.field,raw),undefined);
  }
});

test("rebuilding the IOU requires matching both directions, not guessing a single guilty person",()=>{
  const s=scene("c10-li-debt");
  const decode=raw=>movePiece(s,"ties",raw)?.answers;
  assert.deepEqual(decode("0101____"),{});
  assert.deepEqual(decode("01011011"),{relationship:"cover-and-blackmail",intent:"mutual-kill"});
  assert.deepEqual(decode("01001011"),{relationship:"cover-and-blackmail",intent:outside});
  assert.deepEqual(decode("01011111"),{relationship:outside,intent:"mutual-kill"});
  for(const raw of ["_111_111","010101","0000000x"]) assert.equal(decode(raw),undefined);
});

test("all 2,601 bowl splits conserve the stones and the two mirror-image optima are both playable", () => {
  const bowls = scene("c7-optimal-split");
  const best = bowlOdds(1,0);
  assert.ok(Math.abs(best - 74/99) < 1e-10);
  for (let b=0;b<=50;b++) for (let w=0;w<=50;w++) {
    const p = bowlOdds(b,w);
    const answer = movePiece(bowls, "split", b+","+w).answers.split;
    assert.equal(p, bowlOdds(50-b,50-w));
    if (p === null) {
      assert.equal(answer, undefined);
      continue;
    }
    assert.ok(p <= best);
    assert.equal(answer === "one-black-rest", p === best);
  }
  for (const bad of ["51,3","0,-1","1.5,0","1,3,4","01,01"]) {
    assert.equal(movePiece(bowls,"split",bad), undefined, bad);
  }
  for (const value of ["74,99","148,198","740,990"]) {
    assert.equal(movePiece(bowls,"probability",value).answers.probability,"74/99");
  }
  for (const partial of ["11,","11,0",",1","4,3"]) {
    assert.deepEqual(movePiece(bowls,"probability",partial).answers,{});
  }
  assert.equal(movePiece(bowls,"probability","3,4").answers.probability,"3/4");
  assert.equal(movePiece(bowls,"probability","73,99").answers.probability,outside);
});

test("the box cannot open early, move after failure, or use someone else's key", () => {
  for (const raw of ["key","open","lock.lock","send.open","wait.send","lock..send","send.key.open","send.send.send.send.key"]) {
    assert.equal(inspectRelay(raw),undefined,raw);
  }
  const sequence = "lock.send.key.send.key";
  assert.deepEqual(inspectRelay(sequence), {room:"qixia", gold:false, silver:false, trips:2, result:"awaiting"});
  assert.deepEqual(relayAnswers(sequence), {});
  assert.equal(inspectRelay(sequence+".open").result, "read");
  assert.equal(inspectRelay("send.key.send").result, "exposed");
  assert.equal(inspectRelay("send.send.send.send").result, "delayed");
  assert.equal(inspectRelay("lock.wait").result, "timeout");
});

test("the 34 portrait thumbnails and 59 high resolution textures match their locked masters", async () => {
  const data = JSON.parse(await readFile(new URL("../content/display-art.json", import.meta.url)));
  const portraits = new Set(Object.values(STORY_PORTRAITS));
  assert.equal(Object.keys(data).length, 59);
  assert.equal(portraits.size, 34);
  assert.equal(texture("/art/requiem/bowls-v1.webp"), "/art/requiem/bowls-v1.webp");
  let main = 0, pack = 0, desk = 0;
  for (const [path,entry] of Object.entries(data)) {
    const original = await readPublic(path);
    assert.equal(hash(original),entry.sha256,path);
    main += original.length;
    assert.equal(Boolean(entry.thumb), portraits.has(path));
    for (const variant of ["full","thumb"]) {
      const product = entry[variant];
      if (!product) continue;
      assert.equal(texture(path,variant==="thumb"), product.path);
      const binary = await readPublic(product.path);
      assert.equal(hash(binary),product.sha256,path);
      assert.equal(binary.length,product.bytes);
      pack += binary.length;
      if (variant === "thumb" && !path.includes("/chapter-") && path !== "/art/renyang-v1.png") desk += binary.length;
    }
  }
  assert.ok(pack < main/4);
  assert.ok(desk < 400000);
});
