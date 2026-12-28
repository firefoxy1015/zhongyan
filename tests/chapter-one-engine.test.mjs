import assert from "node:assert/strict";
import test from "node:test";

import {
  CANONICAL_LIAR_TARGET,
  CHAPTER_ONE_DRAFT_SPECS,
  CHAPTER_ONE_MAX_MINUTES,
  CHAPTER_ONE_STORY_IDS,
  challengeForStory,
} from "../app/lib/chapter-one/canon.ts";
import {
  chapterOneDraftFingerprint,
  chapterOneDraftIsAvailable,
  chapterOneReducer,
  completeChapterOneForTests,
  initialChapterOneState,
  sanitizeChapterOneState,
} from "../app/lib/chapter-one/engine.ts";
import {
  selectCanVote,
  selectEvidenceInHand,
  selectRemainingMinutes,
} from "../app/lib/chapter-one/selectors.ts";

function reduce(state, ...actions) {
  return actions.reduce((current, action) => chapterOneReducer(current, action), state);
}

function enterRoom() {
  return reduce(
    initialChapterOneState(),
    { type: "REVEAL_IDENTITY" },
    { type: "ENTER_ROOM" },
  );
}

function recordStory(state, storyId) {
  return chapterOneReducer(state, { type: "RECORD_TESTIMONY", storyId });
}

function challengeCorrectly(state, storyId) {
  const challenge = challengeForStory(storyId);
  assert.ok(challenge, `missing challenge for ${storyId}`);
  return chapterOneReducer(state, { type: "CHALLENGE_STORY", storyId, option: challenge.answer });
}

function placeCorrectDraft(state, puzzleId, overrides = {}) {
  let next = state;
  for (const slot of CHAPTER_ONE_DRAFT_SPECS[puzzleId].slots) {
    next = chapterOneReducer(next, {
      type: "PLACE_DRAFT_ITEM",
      puzzleId,
      slotId: slot.id,
      itemId: overrides[slot.id] ?? slot.answerItemId,
    });
  }
  return next;
}

test("creates a deterministic JSON-serializable first-chapter state", () => {
  const state = initialChapterOneState();
  assert.equal(state.schemaVersion, 1);
  assert.equal(state.phase, "identity");
  assert.deepEqual(state.status, { kind: "playing" });
  assert.equal(state.minutesUsed, 0);
  assert.deepEqual(state.unlockedEvidenceIds, ["rule-exclusive-liar", "host-story"]);
  assert.equal(JSON.stringify(state).includes("{}"), true);
  assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
  assert.equal(Object.values(state).some((value) => value instanceof Set || value instanceof Map), false);
});

test("reveals the private card and never charges duplicate observations or testimony", () => {
  let state = enterRoom();
  assert.equal(state.cardRevealed, true);
  assert.equal(state.observedClueIds.includes("identity"), true);
  assert.equal(state.unlockedEvidenceIds.includes("room:identity"), true);

  state = chapterOneReducer(state, { type: "RECORD_OBSERVATION", clueId: "wall-grid" });
  assert.equal(state.minutesUsed, 1);
  assert.equal(state.unlockedEvidenceIds.includes("room:wall-grid"), true);
  const duplicateObservation = chapterOneReducer(state, { type: "RECORD_OBSERVATION", clueId: "wall-grid" });
  assert.equal(duplicateObservation, state);

  state = recordStory(state, "qiao");
  assert.equal(state.minutesUsed, 2);
  assert.equal(state.unlockedEvidenceIds.includes("qiao-money"), true);
  assert.equal(state.history.some((entry) => /失去意识.*死亡|共同回避/.test(entry.text)), false);
  const duplicateStory = recordStory(state, "qiao");
  assert.equal(duplicateStory, state);
});

test("charges each wrong cross-examination option only once and unlocks the terminal card on success", () => {
  let state = recordStory(enterRoom(), "qiao");
  const challenge = challengeForStory("qiao");
  assert.ok(challenge);
  const wrong = challenge.options.find((option) => option !== challenge.answer);
  assert.ok(wrong);

  state = chapterOneReducer(state, { type: "CHALLENGE_STORY", storyId: "qiao", option: wrong });
  assert.equal(state.minutesUsed, 4);
  assert.equal(state.rejectedChallengeKeys.length, 1);
  assert.equal(state.errors[0].clockCost, 3);

  const repeated = chapterOneReducer(state, { type: "CHALLENGE_STORY", storyId: "qiao", option: wrong });
  assert.equal(repeated, state);

  state = challengeCorrectly(state, "qiao");
  assert.equal(state.minutesUsed, 5);
  assert.equal(state.challengedStoryIds.includes("qiao"), true);
  assert.equal(state.unlockedEvidenceIds.includes("qiao-terminal"), true);
  const repeatedCorrect = challengeCorrectly(state, "qiao");
  assert.equal(repeatedCorrect, state);
});

test("keeps the paper reverse locked until all three front drafts are solved", () => {
  let state = enterRoom();
  assert.equal(chapterOneDraftIsAvailable(state, "rule-reversal"), false);
  const locked = chapterOneReducer(state, {
    type: "PLACE_DRAFT_ITEM",
    puzzleId: "rule-reversal",
    slotId: "exclusive-rule",
    itemId: "rule-exclusive-liar",
  });
  assert.equal(locked.drafts["rule-reversal"].placements["exclusive-rule"], undefined);
  assert.equal(locked.errors[0].code, "DRAFT_LOCKED");
  assert.match(locked.errors[0].message, /case-thread|air-ledger|last-moment/);
});

test("uses evidence cards for the case conflict and all four canonical draft pages", () => {
  const caseSlots = CHAPTER_ONE_DRAFT_SPECS["case-thread"].slots;
  assert.equal(caseSlots.some((slot) => slot.answerItemId === "zhang-trial"), true);
  assert.equal(caseSlots.some((slot) => slot.answerItemId === "li-stakeout"), true);
  assert.equal(CHAPTER_ONE_DRAFT_SPECS["air-ledger"].slots.filter((slot) => slot.kind === "evidence").length, 4);
  assert.equal(CHAPTER_ONE_DRAFT_SPECS["last-moment"].slots.filter((slot) => slot.kind === "evidence").length, 9);
  assert.deepEqual(
    CHAPTER_ONE_DRAFT_SPECS["rule-reversal"].requiredSolvedPuzzleIds,
    ["case-thread", "air-ledger", "last-moment"],
  );

  const completedDrafts = completeChapterOneForTests(enterRoom());
  assert.deepEqual(completedDrafts.solvedPuzzleIds, ["case-thread", "air-ledger", "last-moment", "rule-reversal"]);
  assert.equal(selectCanVote(completedDrafts), true);
  assert.equal(completedDrafts.minutesUsed, 24);
  assert.equal(selectRemainingMinutes(completedDrafts), 36);
  assert.equal(selectEvidenceInHand(completedDrafts).includes("room:headless-body"), true);
});

test("marks each wrong draft field and never charges an unchanged wrong fingerprint twice", () => {
  let state = enterRoom();
  for (const storyId of ["qiao", "zhang", "li", "qixia"]) state = recordStory(state, storyId);
  assert.equal(chapterOneDraftIsAvailable(state, "case-thread"), true);

  state = placeCorrectDraft(state, "case-thread", { "case-verdict": "tile:case:proves-one-liar" });
  const firstFingerprint = chapterOneDraftFingerprint(state, "case-thread");
  state = chapterOneReducer(state, { type: "SUBMIT_DRAFT", puzzleId: "case-thread" });
  assert.equal(state.minutesUsed, 8);
  assert.equal(state.drafts["case-thread"].attempts, 1);
  assert.deepEqual(state.drafts["case-thread"].failedFingerprints, [firstFingerprint]);
  assert.deepEqual(state.errors.map((error) => error.fieldId), ["case-verdict"]);
  assert.equal(state.errors[0].clockCost, 4);
  const reread=chapterOneReducer(enterRoom(),{type:"RESTORE",state:{...state,errors:[]}});
  assert.equal(reread.minutesUsed,state.minutesUsed);
  assert.equal(reread.errors[0].clockCost,0);
  assert.equal(reread.errors[0].message,state.errors[0].message);
  assert.match(reread.errors[0].message,/同一座城市/);

  const repeated = chapterOneReducer(state, { type: "SUBMIT_DRAFT", puzzleId: "case-thread" });
  assert.equal(repeated.minutesUsed, 8);
  assert.equal(repeated.drafts["case-thread"].attempts, 1);
  assert.equal(repeated.errors[0].clockCost, 0);
  assert.match(repeated.errors[0].message, /不再扣时/);

  state = chapterOneReducer(repeated, {
    type: "PLACE_DRAFT_ITEM",
    puzzleId: "case-thread",
    slotId: "case-verdict",
    itemId: "tile:case:unrelated",
  });
  state = chapterOneReducer(state, { type: "SUBMIT_DRAFT", puzzleId: "case-thread" });
  assert.equal(state.minutesUsed, 12);
  assert.equal(state.drafts["case-thread"].attempts, 2);
  assert.equal(state.drafts["case-thread"].failedFingerprints.length, 2);
});

test("moves a physical evidence card instead of duplicating it across slots", () => {
  let state = enterRoom();
  for (const storyId of ["qiao", "zhang", "li", "qixia"]) state = recordStory(state, storyId);
  state = chapterOneReducer(state, {
    type: "PLACE_DRAFT_ITEM",
    puzzleId: "case-thread",
    slotId: "qiao-money",
    itemId: "qiao-money",
  });
  state = chapterOneReducer(state, {
    type: "PLACE_DRAFT_ITEM",
    puzzleId: "case-thread",
    slotId: "zhang-money",
    itemId: "qiao-money",
  });
  assert.equal(state.drafts["case-thread"].placements["qiao-money"], undefined);
  assert.equal(state.drafts["case-thread"].placements["zhang-money"], "qiao-money");
});

test("locks a solved physical draft so later placements cannot invalidate it", () => {
  let state = enterRoom();
  for (const storyId of ["qiao", "zhang", "li", "qixia"]) state = recordStory(state, storyId);
  state = placeCorrectDraft(state, "case-thread");
  state = chapterOneReducer(state, { type: "SUBMIT_DRAFT", puzzleId: "case-thread" });
  assert.equal(state.solvedPuzzleIds.includes("case-thread"), true);
  const solvedPlacements = state.drafts["case-thread"].placements;

  const changed = chapterOneReducer(state, {
    type: "PLACE_DRAFT_ITEM",
    puzzleId: "case-thread",
    slotId: "case-verdict",
    itemId: "tile:case:unrelated",
  });
  const removed = chapterOneReducer(state, {
    type: "REMOVE_DRAFT_ITEM",
    puzzleId: "case-thread",
    slotId: "qiao-money",
  });
  assert.equal(changed, state);
  assert.equal(removed, state);
  assert.deepEqual(state.drafts["case-thread"].placements, solvedPlacements);
});

test("kills the player when an action advances the clock to sixty minutes", () => {
  const state = { ...enterRoom(), minutesUsed: CHAPTER_ONE_MAX_MINUTES - 1 };
  const dead = chapterOneReducer(state, { type: "RECORD_OBSERVATION", clueId: "clock" });
  assert.equal(dead.minutesUsed, 60);
  assert.equal(dead.phase, "result");
  assert.deepEqual(dead.status, { kind: "death", failureId: "timeout" });
  assert.equal(chapterOneReducer(dead, { type: "RECORD_TESTIMONY", storyId: "qiao" }), dead);
  assert.deepEqual(chapterOneReducer(dead, { type: "RETRY_CHECKPOINT" }), initialChapterOneState());
});

test("resolves wrong and canonical votes as deaths and completion", () => {
  let state = completeChapterOneForTests(enterRoom());
  state = chapterOneReducer(state, { type: "OPEN_VOTE" });
  assert.equal(state.phase, "vote");
  state = chapterOneReducer(state, { type: "SELECT_VOTE", targetId: "qixia" });
  state = chapterOneReducer(state, { type: "SUBMIT_VOTE" });
  assert.deepEqual(state.status, { kind: "death", failureId: "wrong-vote" });

  state = chapterOneReducer(state, { type: "RETRY_CHECKPOINT" });
  assert.equal(state.phase, "vote");
  assert.equal(state.selectedVoteTarget, null);
  state = chapterOneReducer(state, { type: "SELECT_VOTE", targetId: CANONICAL_LIAR_TARGET });
  state = chapterOneReducer(state, { type: "SUBMIT_VOTE" });
  assert.deepEqual(state.status, { kind: "complete" });
  assert.equal(state.phase, "result");
});

test("sanitizes unknown ids, impossible completion, invalid placements and clock values", () => {
  const tampered = JSON.parse(JSON.stringify(enterRoom()));
  tampered.minutesUsed = -25;
  tampered.phase = "vote";
  tampered.status = { kind: "complete" };
  tampered.observedClueIds.push("answer-on-wall");
  tampered.recordedStoryIds.push("not-a-character");
  tampered.challengedStoryIds.push("qiao");
  tampered.unlockedEvidenceIds.push("invented-evidence");
  tampered.solvedPuzzleIds = ["case-thread", "rule-reversal", "invented-puzzle"];
  tampered.selectedVoteTarget = CANONICAL_LIAR_TARGET;
  tampered.drafts["case-thread"].placements = {
    "qiao-money": "invented-evidence",
    "unknown-slot": "qiao-money",
  };

  const state = sanitizeChapterOneState(tampered);
  assert.equal(state.minutesUsed, 0);
  assert.equal(state.phase, "deduction");
  assert.deepEqual(state.status, { kind: "playing" });
  assert.equal(state.observedClueIds.includes("answer-on-wall"), false);
  assert.equal(state.recordedStoryIds.includes("not-a-character"), false);
  assert.equal(state.challengedStoryIds.includes("qiao"), false);
  assert.equal(state.unlockedEvidenceIds.includes("invented-evidence"), false);
  assert.deepEqual(state.solvedPuzzleIds, []);
  assert.deepEqual(state.drafts["case-thread"].placements, {});
  assert.equal(state.selectedVoteTarget, null);
});

test("keeps all story-specific terminal cards gated behind the correct challenge", () => {
  let state = enterRoom();
  for (const storyId of CHAPTER_ONE_STORY_IDS) {
    assert.equal(state.unlockedEvidenceIds.includes(`${storyId}-terminal`), false);
    state = recordStory(state, storyId);
    assert.equal(state.unlockedEvidenceIds.includes(`${storyId}-terminal`), false);
    state = challengeCorrectly(state, storyId);
    assert.equal(state.unlockedEvidenceIds.includes(`${storyId}-terminal`), true);
  }
});
