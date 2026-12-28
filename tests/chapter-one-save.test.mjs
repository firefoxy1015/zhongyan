import assert from "node:assert/strict";
import test from "node:test";

import { chapterOneReducer, initialChapterOneState } from "../app/lib/chapter-one/engine.ts";
import {
  CHAPTER_ONE_SAVE_KEY,
  clearChapterOneSession,
  loadChapterOneSession,
  parseChapterOneSession,
  saveChapterOneSession,
} from "../app/lib/chapter-one/save.ts";

function memoryStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

test("round-trips an in-progress chapter-one session without Sets or Maps", () => {
  const storage = memoryStorage();
  let state = initialChapterOneState();
  state = chapterOneReducer(state, { type: "REVEAL_IDENTITY" });
  state = chapterOneReducer(state, { type: "ENTER_ROOM" });
  state = chapterOneReducer(state, { type: "RECORD_OBSERVATION", clueId: "wall-grid" });
  state = chapterOneReducer(state, { type: "RECORD_TESTIMONY", storyId: "qiao" });

  const saved = saveChapterOneSession(storage, state);
  const raw = storage.getItem(CHAPTER_ONE_SAVE_KEY);
  assert.ok(raw);
  assert.doesNotMatch(raw, /\[object Set\]|\[object Map\]/);
  assert.deepEqual(loadChapterOneSession(storage), saved);
  assert.equal(loadChapterOneSession(storage)?.minutesUsed, 2);
  assert.equal(loadChapterOneSession(storage)?.unlockedEvidenceIds.includes("qiao-money"), true);
});

test("rejects malformed envelopes and sanitizes a tampered session", () => {
  const storage = memoryStorage();
  assert.equal(parseChapterOneSession(null), null);
  assert.equal(parseChapterOneSession({ version: 2, state: {} }), null);
  storage.setItem(CHAPTER_ONE_SAVE_KEY, "not-json");
  assert.equal(loadChapterOneSession(storage), null);

  const state = chapterOneReducer(initialChapterOneState(), { type: "REVEAL_IDENTITY" });
  const envelope = {
    version: 1,
    updatedAt: "not-a-date-but-harmless-metadata",
    state: {
      ...state,
      minutesUsed: 999,
      phase: "vote",
      status: { kind: "complete" },
      solvedPuzzleIds: ["rule-reversal"],
      selectedVoteTarget: "renyang",
    },
  };
  storage.setItem(CHAPTER_ONE_SAVE_KEY, JSON.stringify(envelope));
  const restored = loadChapterOneSession(storage);
  assert.equal(restored?.minutesUsed, 60);
  assert.deepEqual(restored?.status, { kind: "death", failureId: "timeout" });
  assert.deepEqual(restored?.solvedPuzzleIds, []);
});

test("clears only the dedicated chapter-one session key", () => {
  const storage = memoryStorage();
  storage.setItem("zhongyan:solo-save:v2", "legacy-progress");
  saveChapterOneSession(storage, initialChapterOneState());
  clearChapterOneSession(storage);
  assert.equal(storage.getItem(CHAPTER_ONE_SAVE_KEY), null);
  assert.equal(storage.getItem("zhongyan:solo-save:v2"), "legacy-progress");
});
