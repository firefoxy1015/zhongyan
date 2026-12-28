import assert from "node:assert/strict";
import test from "node:test";

import { chapterTwoReducer, initialChapterTwoState } from "../app/lib/chapter-two/engine.ts";
import {
  SOLO_SAVE_KEY,
  canEnterChapterTwo,
  loadSoloSave,
  markChapterOneComplete,
  prepareChapterTwoEntry,
  saveChapterTwo,
} from "../app/lib/chapter-two/save.ts";

function storage() {
  const values = new Map();
  return {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
    values,
  };
}

test("does not unlock chapter two without a canonical first-chapter completion", () => {
  const local = storage();
  assert.equal(canEnterChapterTwo(local), false);
  markChapterOneComplete(local);
  assert.equal(canEnterChapterTwo(local), true);
});

test("ignores malformed saved data", () => {
  const local = storage();
  local.setItem(SOLO_SAVE_KEY, "not-json");
  assert.equal(loadSoloSave(local), null);
});

test("persists and restores chapter two state", () => {
  const local = storage();
  markChapterOneComplete(local);
  const state = chapterTwoReducer(initialChapterTwoState(), { type: "ENTER_CHAPTER" });
  saveChapterTwo(local, state);
  const restored = loadSoloSave(local);
  assert.equal(restored?.chapterTwo?.scene, "aftermath");
  assert.equal(restored?.completedChapters.includes(1), true);
});

test("only a fresh chapter-two entry replaces a completed destination save", () => {
  const local = storage();
  markChapterOneComplete(local);
  const opening = chapterTwoReducer(initialChapterTwoState(), { type: "ENTER_CHAPTER" });
  const completed = { ...opening, scene: "complete", status: { kind: "complete" } };
  saveChapterTwo(local, completed);

  const resumed = prepareChapterTwoEntry(local, false);
  assert.equal(resumed.scene, "complete");
  assert.equal(resumed.status.kind, "complete");

  const fresh = prepareChapterTwoEntry(local, true);
  assert.equal(fresh.scene, "aftermath");
  assert.equal(fresh.checkpoint, "c2-a");
  assert.equal(fresh.status.kind, "playing");
  assert.equal(loadSoloSave(local)?.chapterTwo?.scene, "aftermath");
});
