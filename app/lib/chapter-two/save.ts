import { chapterTwoReducer, initialChapterTwoState, sanitizeRestoredState } from "./engine.ts";
import { ANIMATION_SPECS } from "./animation.ts";
import {
  CANONICAL_RESCUE_SEQUENCE, CHARACTER_NAMES, CHAPTER_TWO_OBSERVATIONS, CORRIDOR_BEATS,
  FAILURE_PRESENTATION, PLACE_LABELS, QUESTION_TOKEN_LABELS, WEDGE_IDS, WEDGE_SLOT_IDS,
} from "./canon.ts";
import type { ChapterTwoState } from "./types.ts";

export const SOLO_SAVE_KEY = "zhongyan:solo-save:v2";

export type StorageLike = Pick<Storage, "getItem" | "setItem">;

export interface SoloSaveEnvelope {
  version: 2;
  updatedAt: string;
  completedChapters: number[];
  activeChapter: 1 | 2;
  chapterTwo?: ChapterTwoState;
  lockedAssetVersions: {
    portraits: string;
    voices: string;
  };
}

function appendUnique(items: readonly number[], item: number) {
  return items.includes(item) ? [...items] : [...items, item];
}

export function createEmptySoloSave(): SoloSaveEnvelope {
  return {
    version: 2,
    updatedAt: new Date(0).toISOString(),
    completedChapters: [],
    activeChapter: 1,
    lockedAssetVersions: {
      portraits: "chapter-one-locked-v2",
      voices: "chapter-one-static-v2",
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const puzzles = ["aftermath", "hometown-map", "shield-assembly", "harpoon-rescue", "sky-death", "yes-no"];
const scenes = ["entry", ...puzzles, "zodiac-corridor", "termination-reveal", "death", "complete"];
const observations = CHAPTER_TWO_OBSERVATIONS.map(o => o.id);

function count(value: unknown, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

function oneOf(value: unknown, options: readonly string[]): value is string {
  return typeof value === "string" && options.includes(value);
}

function list(value: unknown, options: readonly string[]) {
  return Array.isArray(value) && value.every(v => oneOf(v, options));
}

function mapping(value: unknown, keys: readonly string[], values: readonly string[]) {
  return isRecord(value) && Object.entries(value).every(([k, v]) => keys.includes(k) && oneOf(v, values));
}

function hasChapterTwoState(value: unknown): value is ChapterTwoState {
  if (!isRecord(value) || value.schemaVersion !== 1) return false;
  const { status, characterStates, aftermath, hometown, shield, rescue, skyDeath, yesNo } = value;
  if (!oneOf(value.scene, scenes) || typeof value.checkpoint !== "string" || !/^c2-[a-h]$/.test(value.checkpoint)
    || !count(value.storyClockMinute, 90) || ![null, 75, 90].some(m => m === value.deadlineMinute)
    || !count(value.dangerTicks, 4) || !count(value.questionCount, 3) || !count(value.daoCount, 4)
    || !count(value.narrativeBeat, CORRIDOR_BEATS.length - 1)) return false;
  if (!isRecord(status) || !oneOf(status.kind, ["playing", "death", "complete", "animating"])
    || (status.kind === "death") !== (value.scene === "death")
    || (status.kind === "complete") !== (value.scene === "complete")
    || (status.kind === "death" && !oneOf(status.failureId, Object.keys(FAILURE_PRESENTATION)))
    || (status.kind === "animating" && !oneOf(status.animationId, Object.keys(ANIMATION_SPECS)))) return false;
  if (!list(value.observedIds, observations) || !list(value.recordedIds, observations) || !list(value.solvedPuzzleIds, puzzles)
    || !Array.isArray(value.history) || !value.history.every(h => isRecord(h) && typeof h.text === "string"
      && typeof h.id === "string" && oneOf(h.scene, scenes) && oneOf(h.kind, ["observation", "deduction", "warning", "result"]))
    || !Array.isArray(value.errors) || !value.errors.every(e => isRecord(e) && typeof e.message === "string"
      && typeof e.fieldId === "string" && typeof e.code === "string" && oneOf(e.scope, puzzles))) return false;
  const cast = Object.keys(CHARACTER_NAMES);
  if (!isRecord(characterStates) || !cast.every(id => {
    const actor = characterStates[id];
    return isRecord(actor) && typeof actor.alive === "boolean" && count(actor.stamina, 3)
      && oneOf(actor.pose, ["standing", "turning-table", "holding-shield", "hanging", "supporting", "injured"])
      && list(actor.injuries, ["tiantian-right-palm", "han-shoulder-harpoon", "han-blood-loss"]);
  })) return false;
  const places = Object.keys(PLACE_LABELS);
  if (!isRecord(aftermath) || (aftermath.selectedReason !== null && !oneOf(aftermath.selectedReason, ["avoid-pain", "head-too-hard", "protect-mask"]))
    || !isRecord(hometown) || !mapping(hometown.placements, cast, places)
    || !Array.isArray(hometown.strokes) || hometown.strokes.length !== 3 || !hometown.strokes.every(row => list(row, places))
    || (hometown.direction !== null && !oneOf(hometown.direction, ["left", "right"]))
    || !count(hometown.scriptedLeftTurns) || !count(hometown.committedRightTurns)
    || !isRecord(shield) || !mapping(shield.placements, WEDGE_IDS, WEDGE_SLOT_IDS)
    || !mapping(shield.orientations, WEDGE_IDS, ["tip-in", "tip-out", "vertical"]) || !list(shield.discardedIds, WEDGE_IDS)
    || !isRecord(rescue) || !count(rescue.step, CANONICAL_RESCUE_SEQUENCE.length) || !Array.isArray(rescue.completedActionIds)
    || rescue.completedActionIds.length !== rescue.step || !rescue.completedActionIds.every((id, i) => id === CANONICAL_RESCUE_SEQUENCE[i])) return false;
  return isRecord(skyDeath)
    && (skyDeath.gameType === null || oneOf(skyDeath.gameType, ["trust-human-sheep", "sheep-can-lie"]))
    && (skyDeath.position === null || oneOf(skyDeath.position, ["wall", "under-holes"]))
    && (skyDeath.boardUse === null || oneOf(skyDeath.boardUse, ["shield", "floor-cover", "ceiling-anchor"]))
    && (skyDeath.insertion === null || oneOf(skyDeath.insertion, ["flat", "vertical-then-horizontal"]))
    && isRecord(yesNo) && list(yesNo.tokenIds, Object.keys(QUESTION_TOKEN_LABELS))
    && (yesNo.solvedText === null || typeof yesNo.solvedText === "string")
    && Array.isArray(yesNo.branches) && yesNo.branches.every(b => isRecord(b) && typeof b.pullForced === "boolean"
      && oneOf(b.currentAnswer, ["yes", "no"]) && oneOf(b.nextAnswer, ["yes", "no", "unconstrained"]));
}

export function parseSoloSave(value: unknown): SoloSaveEnvelope | null {
  if (!isRecord(value) || value.version !== 2 || !Array.isArray(value.completedChapters)) return null;
  if (value.activeChapter !== 1 && value.activeChapter !== 2) return null;
  if (!isRecord(value.lockedAssetVersions)) return null;
  if (typeof value.lockedAssetVersions.portraits !== "string" || typeof value.lockedAssetVersions.voices !== "string") return null;

  const completedChapters = value.completedChapters.filter((item): item is number => typeof item === "number" && Number.isInteger(item));
  const chapterTwo = hasChapterTwoState(value.chapterTwo) ? sanitizeRestoredState(value.chapterTwo) : undefined;

  return {
    version: 2,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date(0).toISOString(),
    completedChapters: [...new Set(completedChapters)],
    activeChapter: value.activeChapter,
    chapterTwo,
    lockedAssetVersions: {
      portraits: value.lockedAssetVersions.portraits,
      voices: value.lockedAssetVersions.voices,
    },
  };
}

export function loadSoloSave(storage: Pick<StorageLike, "getItem">): SoloSaveEnvelope | null {
  const raw = storage.getItem(SOLO_SAVE_KEY);
  if (!raw) return null;
  try {
    return parseSoloSave(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveSoloState(storage: StorageLike, state: SoloSaveEnvelope) {
  storage.setItem(SOLO_SAVE_KEY, JSON.stringify({ ...state, updatedAt: new Date().toISOString() }));
}

export function markChapterOneComplete(storage: StorageLike) {
  const current = loadSoloSave(storage) ?? createEmptySoloSave();
  saveSoloState(storage, {
    ...current,
    completedChapters: appendUnique(current.completedChapters, 1),
    activeChapter: 2,
  });
}

export function saveChapterTwo(storage: StorageLike, chapterTwo: ChapterTwoState) {
  const current = loadSoloSave(storage) ?? createEmptySoloSave();
  saveSoloState(storage, {
    ...current,
    activeChapter: 2,
    chapterTwo,
  });
}

export function markChapterTwoComplete(storage: StorageLike, chapterTwo: ChapterTwoState) {
  const current = loadSoloSave(storage) ?? createEmptySoloSave();
  saveSoloState(storage, {
    ...current,
    completedChapters: appendUnique(current.completedChapters, 2),
    activeChapter: 2,
    chapterTwo,
  });
}

export function canEnterChapterTwo(storage: Pick<StorageLike, "getItem">) {
  return loadSoloSave(storage)?.completedChapters.includes(1) ?? false;
}

export function createFreshChapterTwoSave(storage: StorageLike) {
  const current = loadSoloSave(storage) ?? createEmptySoloSave();
  const chapterTwo = initialChapterTwoState();
  saveSoloState(storage, {
    ...current,
    activeChapter: 2,
    chapterTwo,
  });
  return chapterTwo;
}

export function prepareChapterTwoEntry(storage: StorageLike, freshStartRequested: boolean) {
  const current = loadSoloSave(storage);
  if (!freshStartRequested && current?.chapterTwo && current.chapterTwo.scene !== "entry") return current.chapterTwo;

  const entryState = freshStartRequested || !current?.chapterTwo
    ? createFreshChapterTwoSave(storage)
    : current.chapterTwo;
  const openingState = chapterTwoReducer(entryState, { type: "ENTER_CHAPTER" });
  saveChapterTwo(storage, openingState);
  return openingState;
}
