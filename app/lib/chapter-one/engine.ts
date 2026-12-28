import type { DeductionPuzzleId, RoomClueId } from "../deduction-game.ts";
import { transcript } from "./interrogation.ts";
import { marginalia } from "./marginalia.ts";
import {
  CANONICAL_LIAR_TARGET,
  CHAPTER_ONE_DRAFT_SPECS,
  CHAPTER_ONE_MAX_MINUTES,
  CHAPTER_ONE_STORY_IDS,
  INITIAL_CHAPTER_ONE_EVIDENCE_IDS,
  challengeForStory,
  chapterOneDraftSpec,
  evidenceUnlockedByChallenge,
  evidenceUnlockedByObservation,
  evidenceUnlockedByTestimony,
  isChapterOneCharacterId,
  isChapterOneDraftItemId,
  isChapterOneEvidenceId,
  isChapterOnePuzzleId,
  isChapterOneRoomClueId,
  isChapterOneSuspectId,
  roomClueById,
  storyById,
} from "./canon.ts";
import type {
  ChapterOneAction,
  ChapterOneCharacterId,
  ChapterOneCheckpoint,
  ChapterOneDraftItemId,
  ChapterOneDraftState,
  ChapterOneEvidenceId,
  ChapterOneFieldError,
  ChapterOneHistoryEntry,
  ChapterOnePhase,
  ChapterOneState,
  ChapterOneStatus,
} from "./types.ts";

const PUZZLE_IDS = Object.keys(CHAPTER_ONE_DRAFT_SPECS) as DeductionPuzzleId[];
const HISTORY_KINDS = ["observation", "testimony", "challenge", "deduction", "warning", "result"] as const;
const PHASES = ["identity", "investigation", "deduction", "vote", "result"] as const;
const CHECKPOINTS = ["identity", "investigation", "deduction", "vote"] as const;

function emptyDraft(): ChapterOneDraftState {
  return { placements: {}, attempts: 0, failedFingerprints: [] };
}

function emptyDrafts(): ChapterOneState["drafts"] {
  return {
    "case-thread": emptyDraft(),
    "air-ledger": emptyDraft(),
    "last-moment": emptyDraft(),
    "rule-reversal": emptyDraft(),
  };
}

export function initialChapterOneState(): ChapterOneState {
  return {
    schemaVersion: 1,
    phase: "identity",
    checkpoint: "identity",
    status: { kind: "playing" },
    cardRevealed: false,
    minutesUsed: 0,
    observedClueIds: [],
    recordedStoryIds: [],
    challengedStoryIds: [],
    rejectedChallengeKeys: [],
    unlockedEvidenceIds: [...INITIAL_CHAPTER_ONE_EVIDENCE_IDS],
    drafts: emptyDrafts(),
    solvedPuzzleIds: [],
    errors: [],
    selectedVoteTarget: null,
    history: [{
      id: "opening-rule",
      kind: "observation",
      text: "人羊：所有讲故事的人中，有且只有一位说谎者。",
    }],
  };
}

function appendUnique<T>(items: readonly T[], item: T): T[] {
  return items.includes(item) ? [...items] : [...items, item];
}

function appendManyUnique<T>(items: readonly T[], additions: readonly T[]): T[] {
  return [...new Set([...items, ...additions])];
}

function addHistory(
  state: ChapterOneState,
  kind: ChapterOneHistoryEntry["kind"],
  text: string,
): ChapterOneState {
  const entry: ChapterOneHistoryEntry = {
    id: `${state.history.length}:${kind}:${text}`,
    kind,
    text,
  };
  return { ...state, history: [...state.history.slice(-39), entry] };
}

function spendMinutes(state: ChapterOneState, amount: number): ChapterOneState {
  if (amount <= 0) return state;
  const minutesUsed = Math.min(CHAPTER_ONE_MAX_MINUTES, state.minutesUsed + amount);
  if (minutesUsed < CHAPTER_ONE_MAX_MINUTES) return { ...state, minutesUsed };
  return {
    ...state,
    minutesUsed: CHAPTER_ONE_MAX_MINUTES,
    phase: "result",
    status: { kind: "death", failureId: "timeout" },
  };
}

function withErrors(state: ChapterOneState, errors: readonly ChapterOneFieldError[]): ChapterOneState {
  return { ...state, errors: [...errors] };
}

function clearErrorsFor(
  state: ChapterOneState,
  scope: ChapterOneFieldError["scope"],
  fieldId?: string,
): ChapterOneState {
  const errors = state.errors.filter((error) => (
    error.scope !== scope || (fieldId !== undefined && error.fieldId !== fieldId)
  ));
  return errors.length === state.errors.length ? state : { ...state, errors };
}

function draftMissingRequirements(state: ChapterOneState, puzzleId: DeductionPuzzleId) {
  const spec = chapterOneDraftSpec(puzzleId);
  return {
    evidenceIds: spec.requiredEvidenceIds.filter((evidenceId) => !state.unlockedEvidenceIds.includes(evidenceId)),
    puzzleIds: spec.requiredSolvedPuzzleIds.filter((requiredId) => !state.solvedPuzzleIds.includes(requiredId)),
  };
}

export function chapterOneDraftIsAvailable(state: ChapterOneState, puzzleId: DeductionPuzzleId): boolean {
  const missing = draftMissingRequirements(state, puzzleId);
  return missing.evidenceIds.length === 0 && missing.puzzleIds.length === 0;
}

export function chapterOneDraftFingerprint(state: ChapterOneState, puzzleId: DeductionPuzzleId): string {
  const spec = chapterOneDraftSpec(puzzleId);
  const placements = state.drafts[puzzleId].placements;
  return JSON.stringify(spec.slots.map((slot) => [slot.id, placements[slot.id] ?? null]));
}

function draftErrors(state: ChapterOneState, puzzleId: DeductionPuzzleId): ChapterOneFieldError[] {
  const spec = chapterOneDraftSpec(puzzleId);
  return spec.slots
    .filter((slot) => state.drafts[puzzleId].placements[slot.id] !== slot.answerItemId)
    .map((slot) => {
      const missing = state.drafts[puzzleId].placements[slot.id] === undefined;
      return {
        scope: puzzleId,
        fieldId: slot.id,
        code: missing ? "DRAFT_SLOT_EMPTY" : "DRAFT_ITEM_WRONG",
        message: missing ? `${slot.label}还没有放入证物或磁贴。` : marginalia[slot.id] ?? `${slot.label}与已经记录的事实不相符。`,
      };
    });
}

export function chapterOneDraftIsCorrect(state: ChapterOneState, puzzleId: DeductionPuzzleId): boolean {
  return draftErrors(state, puzzleId).length === 0;
}

function lockedDraftError(state: ChapterOneState, puzzleId: DeductionPuzzleId): ChapterOneState {
  const missing = draftMissingRequirements(state, puzzleId);
  const parts = [
    missing.evidenceIds.length > 0 ? `缺少 ${missing.evidenceIds.length} 张证物` : "",
    missing.puzzleIds.length > 0 ? `还需完成 ${missing.puzzleIds.join("、")}` : "",
  ].filter(Boolean);
  return withErrors(state, [{
    scope: puzzleId,
    fieldId: "gate",
    code: "DRAFT_LOCKED",
    message: parts.length > 0 ? `这页尚未解锁：${parts.join("；")}。` : "这页尚未解锁。",
  }]);
}

function itemAllowedForSlot(
  state: ChapterOneState,
  puzzleId: DeductionPuzzleId,
  slotId: string,
  itemId: ChapterOneDraftItemId,
): boolean {
  const slot = chapterOneDraftSpec(puzzleId).slots.find((candidate) => candidate.id === slotId);
  if (!slot) return false;
  if (slot.kind === "evidence") {
    return isChapterOneEvidenceId(itemId) && state.unlockedEvidenceIds.includes(itemId);
  }
  return (slot.options ?? []).some((option) => option.id === itemId);
}

function removeEvidenceFromEveryDraft(
  drafts: ChapterOneState["drafts"],
  evidenceId: ChapterOneEvidenceId,
): ChapterOneState["drafts"] {
  let changed = false;
  const nextDrafts = { ...drafts };
  for (const puzzleId of PUZZLE_IDS) {
    const placements = Object.fromEntries(
      Object.entries(drafts[puzzleId].placements).filter(([, itemId]) => itemId !== evidenceId),
    ) as Record<string, ChapterOneDraftItemId>;
    if (Object.keys(placements).length !== Object.keys(drafts[puzzleId].placements).length) {
      nextDrafts[puzzleId] = { ...drafts[puzzleId], placements };
      changed = true;
    }
  }
  return changed ? nextDrafts : drafts;
}

function placeDraftItem(
  state: ChapterOneState,
  puzzleId: DeductionPuzzleId,
  slotId: string,
  itemId: ChapterOneDraftItemId,
): ChapterOneState {
  if (state.solvedPuzzleIds.includes(puzzleId)) return state;
  if (!chapterOneDraftIsAvailable(state, puzzleId)) return lockedDraftError(state, puzzleId);
  if (!itemAllowedForSlot(state, puzzleId, slotId, itemId)) return state;
  if (state.drafts[puzzleId].placements[slotId] === itemId) return state;
  if (isChapterOneEvidenceId(itemId)) {
    const belongsToSolvedDraft = state.solvedPuzzleIds.some((solvedId) => (
      Object.values(state.drafts[solvedId].placements).includes(itemId)
    ));
    if (belongsToSolvedDraft) return state;
  }

  const drafts = isChapterOneEvidenceId(itemId)
    ? removeEvidenceFromEveryDraft(state.drafts, itemId)
    : state.drafts;
  const nextDraft = {
    ...drafts[puzzleId],
    placements: { ...drafts[puzzleId].placements, [slotId]: itemId },
  };
  return clearErrorsFor({
    ...state,
    phase: "deduction",
    checkpoint: "deduction",
    drafts: { ...drafts, [puzzleId]: nextDraft },
  }, puzzleId, slotId);
}

function removeDraftItem(state: ChapterOneState, puzzleId: DeductionPuzzleId, slotId: string): ChapterOneState {
  if (state.solvedPuzzleIds.includes(puzzleId)) return state;
  if (!chapterOneDraftSpec(puzzleId).slots.some((slot) => slot.id === slotId)) return state;
  if (!(slotId in state.drafts[puzzleId].placements)) return state;
  const placements = { ...state.drafts[puzzleId].placements };
  delete placements[slotId];
  return clearErrorsFor({
    ...state,
    drafts: { ...state.drafts, [puzzleId]: { ...state.drafts[puzzleId], placements } },
  }, puzzleId, slotId);
}

function submitDraft(state: ChapterOneState, puzzleId: DeductionPuzzleId): ChapterOneState {
  if (state.solvedPuzzleIds.includes(puzzleId)) return state;
  if (!chapterOneDraftIsAvailable(state, puzzleId)) return lockedDraftError(state, puzzleId);

  const errors = draftErrors(state, puzzleId);
  if (errors.length === 0) {
    const spec = chapterOneDraftSpec(puzzleId);
    return addHistory({
      ...state,
      phase: "deduction",
      checkpoint: "deduction",
      solvedPuzzleIds: appendUnique(state.solvedPuzzleIds, puzzleId),
      errors: [],
    }, "deduction", spec.success);
  }

  const fingerprint = chapterOneDraftFingerprint(state, puzzleId);
  const draft = state.drafts[puzzleId];
  if (draft.failedFingerprints.includes(fingerprint)) {
    return withErrors(state, errors.map((error) => ({
      ...error,
      clockCost: 0,
      message: `${error.message} 这套摆法已经检查过，本次不再扣时。`,
    })));
  }

  const chargedErrors = errors.map((error) => ({ ...error, clockCost: 4 }));
  const next = addHistory({
    ...state,
    phase: "deduction",
    checkpoint: "deduction",
    drafts: {
      ...state.drafts,
      [puzzleId]: {
        ...draft,
        attempts: draft.attempts + 1,
        failedFingerprints: [...draft.failedFingerprints, fingerprint],
      },
    },
    errors: chargedErrors,
  }, "warning", `${chapterOneDraftSpec(puzzleId).tab}有 ${errors.length} 处不能成立，座钟前进四分钟。`);
  return spendMinutes(next, 4);
}

function recordObservation(state: ChapterOneState, clueId: RoomClueId): ChapterOneState {
  if (state.observedClueIds.includes(clueId)) return state;
  const clue = roomClueById(clueId);
  if (!clue) return state;
  const next = addHistory({
    ...state,
    observedClueIds: [...state.observedClueIds, clueId],
    unlockedEvidenceIds: appendManyUnique(state.unlockedEvidenceIds, evidenceUnlockedByObservation(clueId)),
  }, "observation", clue.note);
  return spendMinutes(next, clueId === "identity" ? 0 : 1);
}

function recordTestimony(state: ChapterOneState, storyId: ChapterOneCharacterId): ChapterOneState {
  if (state.recordedStoryIds.includes(storyId)) return state;
  const story = storyById(storyId);
  if (!story) return state;
  const next = addHistory({
    ...state,
    recordedStoryIds: [...state.recordedStoryIds, storyId],
    unlockedEvidenceIds: appendManyUnique(state.unlockedEvidenceIds, evidenceUnlockedByTestimony(storyId)),
  }, "testimony", `${story.name}的证词已记录。`);
  return spendMinutes(next, 1);
}

function challengeStory(state: ChapterOneState, storyId: ChapterOneCharacterId, option: string): ChapterOneState {
  if (!state.recordedStoryIds.includes(storyId)) {
    return withErrors(state, [{
      scope: "challenge",
      fieldId: storyId,
      code: "TESTIMONY_NOT_RECORDED",
      message: "先完整记录这名讲述者的证词，再选择追问焦点。",
    }]);
  }
  if (state.challengedStoryIds.includes(storyId)) return state;
  const challenge = challengeForStory(storyId);
  if (!challenge || !challenge.options.includes(option)) return state;

  const key = `${storyId}:${option}`;
  if (option !== challenge.answer) {
    if (state.rejectedChallengeKeys.includes(key)) return state;
    const detail = transcript(storyId).spans.find(span => span.option === option)!;
    const next = addHistory({
      ...state,
      rejectedChallengeKeys: [...state.rejectedChallengeKeys, key],
      errors: [{
        scope: "challenge",
        fieldId: key,
        code: "CHALLENGE_DID_NOT_BREAK_STORY",
        message: detail.reason!,
        clockCost: 3,
      }],
    }, "warning", `${storyById(storyId)?.name}：“${detail.phrase}”。${detail.reason}（用时三分钟）`);
    return spendMinutes(next, 3);
  }

  const next = addHistory({
    ...state,
    challengedStoryIds: [...state.challengedStoryIds, storyId],
    unlockedEvidenceIds: appendManyUnique(state.unlockedEvidenceIds, evidenceUnlockedByChallenge(storyId)),
    errors: state.errors.filter((error) => error.scope !== "challenge"),
  }, "challenge", challenge.reaction);
  return spendMinutes(next, 1);
}

function recomputeEvidence(
  cardRevealed: boolean,
  observedClueIds: readonly RoomClueId[],
  recordedStoryIds: readonly ChapterOneCharacterId[],
  challengedStoryIds: readonly ChapterOneCharacterId[],
): ChapterOneEvidenceId[] {
  let evidenceIds: ChapterOneEvidenceId[] = [...INITIAL_CHAPTER_ONE_EVIDENCE_IDS];
  if (cardRevealed) evidenceIds = appendManyUnique(evidenceIds, ["room:identity"]);
  for (const clueId of observedClueIds) {
    evidenceIds = appendManyUnique(evidenceIds, evidenceUnlockedByObservation(clueId));
  }
  for (const storyId of recordedStoryIds) {
    evidenceIds = appendManyUnique(evidenceIds, evidenceUnlockedByTestimony(storyId));
  }
  for (const storyId of challengedStoryIds) {
    evidenceIds = appendManyUnique(evidenceIds, evidenceUnlockedByChallenge(storyId));
  }
  return evidenceIds;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function uniqueFiltered<T>(value: unknown, guard: (item: unknown) => item is T): T[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(guard))];
}

function sanitizeHistory(value: unknown): ChapterOneHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).flatMap((entry) => {
    const kind = entry.kind;
    const text = entry.text;
    const id = entry.id;
    if (typeof kind !== "string" || !(HISTORY_KINDS as readonly string[]).includes(kind)) return [];
    if (typeof text !== "string" || text.length === 0 || text.length > 1_000) return [];
    if (typeof id !== "string" || id.length === 0 || id.length > 1_200) return [];
    return [{ id, kind: kind as ChapterOneHistoryEntry["kind"], text }];
  }).slice(-40);
}

function sanitizeDrafts(
  value: unknown,
  unlockedEvidenceIds: readonly ChapterOneEvidenceId[],
): ChapterOneState["drafts"] {
  const source = isRecord(value) ? value : {};
  const drafts = emptyDrafts();
  const placedEvidenceIds = new Set<ChapterOneEvidenceId>();

  for (const puzzleId of PUZZLE_IDS) {
    const candidate = isRecord(source[puzzleId]) ? source[puzzleId] : {};
    const candidatePlacements = isRecord(candidate.placements) ? candidate.placements : {};
    const placements: Record<string, ChapterOneDraftItemId> = {};
    for (const slot of chapterOneDraftSpec(puzzleId).slots) {
      const itemId = candidatePlacements[slot.id];
      if (!isChapterOneDraftItemId(itemId)) continue;
      if (slot.kind === "tile" && !(slot.options ?? []).some((option) => option.id === itemId)) continue;
      if (slot.kind === "evidence") {
        if (!isChapterOneEvidenceId(itemId) || !unlockedEvidenceIds.includes(itemId) || placedEvidenceIds.has(itemId)) continue;
        placedEvidenceIds.add(itemId);
      }
      placements[slot.id] = itemId;
    }
    const attempts = Number.isInteger(candidate.attempts)
      ? Math.max(0, Math.min(999, candidate.attempts as number))
      : 0;
    const failedFingerprints = Array.isArray(candidate.failedFingerprints)
      ? [...new Set(candidate.failedFingerprints.filter((item): item is string => typeof item === "string" && item.length <= 2_000))].slice(-100)
      : [];
    drafts[puzzleId] = { placements, attempts, failedFingerprints };
  }
  return drafts;
}

function sanitizeSolvedPuzzles(
  requested: readonly DeductionPuzzleId[],
  state: ChapterOneState,
): DeductionPuzzleId[] {
  const solved: DeductionPuzzleId[] = [];
  for (const puzzleId of PUZZLE_IDS) {
    if (!requested.includes(puzzleId)) continue;
    const candidate = { ...state, solvedPuzzleIds: solved };
    if (chapterOneDraftIsAvailable(candidate, puzzleId) && chapterOneDraftIsCorrect(candidate, puzzleId)) {
      solved.push(puzzleId);
    }
  }
  return solved;
}

function sanitizePhase(value: unknown): ChapterOnePhase {
  return typeof value === "string" && (PHASES as readonly string[]).includes(value)
    ? value as ChapterOnePhase
    : "identity";
}

function sanitizeCheckpoint(value: unknown): ChapterOneCheckpoint {
  return typeof value === "string" && (CHECKPOINTS as readonly string[]).includes(value)
    ? value as ChapterOneCheckpoint
    : "identity";
}

function sanitizeStatus(value: unknown): ChapterOneStatus {
  if (!isRecord(value)) return { kind: "playing" };
  if (value.kind === "complete") return { kind: "complete" };
  if (value.kind === "death" && (value.failureId === "timeout" || value.failureId === "wrong-vote")) {
    return { kind: "death", failureId: value.failureId };
  }
  return { kind: "playing" };
}

export function sanitizeChapterOneState(value: unknown): ChapterOneState {
  if (!isRecord(value) || value.schemaVersion !== 1) return initialChapterOneState();

  const cardRevealed = value.cardRevealed === true;
  let observedClueIds = uniqueFiltered(value.observedClueIds, isChapterOneRoomClueId);
  if (!cardRevealed) observedClueIds = observedClueIds.filter((clueId) => clueId !== "identity");
  if (cardRevealed && !observedClueIds.includes("identity")) observedClueIds = ["identity", ...observedClueIds];
  const recordedStoryIds = uniqueFiltered(value.recordedStoryIds, isChapterOneCharacterId);
  const challengedStoryIds = uniqueFiltered(value.challengedStoryIds, isChapterOneCharacterId)
    .filter((storyId) => recordedStoryIds.includes(storyId));
  const rejectedChallengeKeys = Array.isArray(value.rejectedChallengeKeys)
    ? [...new Set(value.rejectedChallengeKeys.filter((item): item is string => {
        if (typeof item !== "string") return false;
        const separator = item.indexOf(":");
        if (separator <= 0) return false;
        const storyId = item.slice(0, separator);
        const option = item.slice(separator + 1);
        if (!isChapterOneCharacterId(storyId)) return false;
        const challenge = challengeForStory(storyId);
        return Boolean(challenge?.options.includes(option) && option !== challenge.answer);
      }))]
    : [];
  const unlockedEvidenceIds = recomputeEvidence(cardRevealed, observedClueIds, recordedStoryIds, challengedStoryIds);
  const drafts = sanitizeDrafts(value.drafts, unlockedEvidenceIds);
  const minutesUsed = typeof value.minutesUsed === "number" && Number.isFinite(value.minutesUsed)
    ? Math.max(0, Math.min(CHAPTER_ONE_MAX_MINUTES, Math.floor(value.minutesUsed)))
    : 0;
  const selectedVoteTarget = isChapterOneSuspectId(value.selectedVoteTarget) ? value.selectedVoteTarget : null;

  let state: ChapterOneState = {
    schemaVersion: 1,
    phase: sanitizePhase(value.phase),
    checkpoint: sanitizeCheckpoint(value.checkpoint),
    status: sanitizeStatus(value.status),
    cardRevealed,
    minutesUsed,
    observedClueIds,
    recordedStoryIds,
    challengedStoryIds,
    rejectedChallengeKeys,
    unlockedEvidenceIds,
    drafts,
    solvedPuzzleIds: [],
    errors: [],
    selectedVoteTarget,
    history: sanitizeHistory(value.history),
  };
  state.solvedPuzzleIds = sanitizeSolvedPuzzles(
    uniqueFiltered(value.solvedPuzzleIds, isChapterOnePuzzleId),
    state,
  );

  if (!cardRevealed) {
    state = { ...state, phase: "identity", checkpoint: "identity", status: { kind: "playing" } };
  } else if (minutesUsed >= CHAPTER_ONE_MAX_MINUTES) {
    state = { ...state, phase: "result", status: { kind: "death", failureId: "timeout" } };
  } else if (state.status.kind === "complete") {
    if (!state.solvedPuzzleIds.includes("rule-reversal") || selectedVoteTarget !== CANONICAL_LIAR_TARGET) {
      state = { ...state, phase: "deduction", checkpoint: "deduction", status: { kind: "playing" }, selectedVoteTarget: null };
    } else {
      state = { ...state, phase: "result", checkpoint: "vote" };
    }
  } else if (state.status.kind === "death") {
    if (state.status.failureId === "wrong-vote" && (!selectedVoteTarget || selectedVoteTarget === CANONICAL_LIAR_TARGET)) {
      state = { ...state, phase: "vote", checkpoint: "vote", status: { kind: "playing" }, selectedVoteTarget: null };
    } else {
      state = { ...state, phase: "result" };
    }
  } else if (state.phase === "vote" && !state.solvedPuzzleIds.includes("rule-reversal")) {
    state = { ...state, phase: "deduction", checkpoint: "deduction", selectedVoteTarget: null };
  } else if (state.phase === "result") {
    state = {
      ...state,
      phase: state.solvedPuzzleIds.includes("rule-reversal") ? "vote" : "deduction",
      checkpoint: state.solvedPuzzleIds.includes("rule-reversal") ? "vote" : "deduction",
    };
  }

  // Rebuild notes from rejected placements; never trust stored feedback or expose a new answer.
  for (const puzzleId of PUZZLE_IDS) {
    if (state.solvedPuzzleIds.includes(puzzleId) || !chapterOneDraftIsAvailable(state,puzzleId)) continue;
    const failed=state.drafts[puzzleId].failedFingerprints;
    if (failed.includes(chapterOneDraftFingerprint(state,puzzleId))) {
      state.errors.push(...draftErrors(state,puzzleId).map(error=>({...error,clockCost:0})));
    }
  }
  if (state.history.length === 0) state.history = initialChapterOneState().history;
  return state;
}

export function chapterOneReducer(state: ChapterOneState, action: ChapterOneAction): ChapterOneState {
  if (action.type === "RESTORE") return sanitizeChapterOneState(action.state);
  if (action.type === "RESET_CHAPTER") return initialChapterOneState();
  if (action.type === "RETRY_CHECKPOINT") {
    if (state.status.kind !== "death") return state;
    if (state.status.failureId === "wrong-vote") {
      return {
        ...state,
        phase: "vote",
        checkpoint: "vote",
        status: { kind: "playing" },
        selectedVoteTarget: null,
        errors: [],
      };
    }
    return initialChapterOneState();
  }
  if (state.status.kind !== "playing") return state;

  switch (action.type) {
    case "REVEAL_IDENTITY": {
      if (state.cardRevealed) return state;
      return addHistory({
        ...state,
        cardRevealed: true,
        observedClueIds: appendUnique(state.observedClueIds, "identity"),
        unlockedEvidenceIds: appendManyUnique(state.unlockedEvidenceIds, ["room:identity"]),
      }, "observation", "齐夏看清了自己的身份牌：说谎者。");
    }
    case "ENTER_ROOM":
      if (!state.cardRevealed || state.phase !== "identity") return state;
      return {
        ...state,
        phase: "investigation",
        checkpoint: "investigation",
        errors: [],
      };
    case "RECORD_OBSERVATION":
      if (state.phase !== "investigation" && state.phase !== "deduction") return state;
      return recordObservation(state, action.clueId);
    case "RECORD_TESTIMONY":
      if (state.phase !== "investigation" && state.phase !== "deduction") return state;
      return recordTestimony(state, action.storyId);
    case "CHALLENGE_STORY":
      if (state.phase !== "investigation" && state.phase !== "deduction") return state;
      return challengeStory(state, action.storyId, action.option);
    case "PLACE_DRAFT_ITEM":
      if (!isChapterOnePuzzleId(action.puzzleId) || !isChapterOneDraftItemId(action.itemId)) return state;
      return placeDraftItem(state, action.puzzleId, action.slotId, action.itemId);
    case "REMOVE_DRAFT_ITEM":
      if (!isChapterOnePuzzleId(action.puzzleId)) return state;
      return removeDraftItem(state, action.puzzleId, action.slotId);
    case "SUBMIT_DRAFT":
      if (!isChapterOnePuzzleId(action.puzzleId)) return state;
      return submitDraft(state, action.puzzleId);
    case "OPEN_VOTE":
      if (!state.solvedPuzzleIds.includes("rule-reversal")) {
        return withErrors(state, [{
          scope: "vote",
          fieldId: "gate",
          code: "VOTE_LOCKED",
          message: "纸背还没有闭合，不能拿起白纸投票。",
        }]);
      }
      return { ...state, phase: "vote", checkpoint: "vote", errors: [], selectedVoteTarget: null };
    case "SELECT_VOTE":
      if (state.phase !== "vote" || !isChapterOneSuspectId(action.targetId)) return state;
      return clearErrorsFor({ ...state, selectedVoteTarget: action.targetId }, "vote");
    case "SUBMIT_VOTE": {
      if (state.phase !== "vote") return state;
      if (!state.selectedVoteTarget) {
        return withErrors(state, [{
          scope: "vote",
          fieldId: "target",
          code: "VOTE_TARGET_MISSING",
          message: "白纸上还没有写下名字。",
        }]);
      }
      if (state.selectedVoteTarget === CANONICAL_LIAR_TARGET) {
        return addHistory({ ...state, phase: "result", status: { kind: "complete" }, errors: [] }, "result", "九张纸写下了同一个名字：人羊。");
      }
      return addHistory({ ...state, phase: "result", status: { kind: "death", failureId: "wrong-vote" }, errors: [] }, "result", "错误的一票使说谎者存活，其余参与者全部出局。");
    }
    default:
      return state;
  }
}

export function completeChapterOneForTests(state: ChapterOneState): ChapterOneState {
  let next = state;
  for (const clueId of ["host-account", "wall-grid", "clock", "occupants", "air-rate", "headless-body"] as const) {
    next = chapterOneReducer(next, { type: "RECORD_OBSERVATION", clueId });
  }
  for (const storyId of CHAPTER_ONE_STORY_IDS) {
    next = chapterOneReducer(next, { type: "RECORD_TESTIMONY", storyId });
    const challenge = challengeForStory(storyId);
    if (challenge) next = chapterOneReducer(next, { type: "CHALLENGE_STORY", storyId, option: challenge.answer });
  }
  for (const puzzleId of PUZZLE_IDS) {
    for (const slot of chapterOneDraftSpec(puzzleId).slots) {
      next = chapterOneReducer(next, {
        type: "PLACE_DRAFT_ITEM",
        puzzleId,
        slotId: slot.id,
        itemId: slot.answerItemId,
      });
    }
    next = chapterOneReducer(next, { type: "SUBMIT_DRAFT", puzzleId });
  }
  return next;
}
