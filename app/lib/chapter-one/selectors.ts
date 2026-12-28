import type { DeductionPuzzleId } from "../deduction-game.ts";
import {
  CHAPTER_ONE_DRAFT_SPECS,
  CHAPTER_ONE_MAX_MINUTES,
  CHAPTER_ONE_ROOM_CLUE_IDS,
  CHAPTER_ONE_STORY_IDS,
} from "./canon.ts";
import { chapterOneDraftIsAvailable } from "./engine.ts";
import type {
  ChapterOneEvidenceId,
  ChapterOneFailureId,
  ChapterOneFieldError,
  ChapterOneState,
} from "./types.ts";

export interface ChapterOneProgressView {
  observedRoomClues: number;
  totalRoomClues: number;
  recordedStories: number;
  challengedStories: number;
  totalStories: number;
  solvedDrafts: number;
  totalDrafts: number;
}

export interface ChapterOneView {
  phase: ChapterOneState["phase"];
  objective: string;
  notice: string | null;
  clockLabel: string;
  remainingMinutes: number;
  urgent: boolean;
  canVote: boolean;
  progress: ChapterOneProgressView;
  availableDraftIds: DeductionPuzzleId[];
  evidenceInHand: ChapterOneEvidenceId[];
  errors: readonly ChapterOneFieldError[];
  failureId: ChapterOneFailureId | null;
}

export function selectRemainingMinutes(state: ChapterOneState): number {
  return Math.max(0, CHAPTER_ONE_MAX_MINUTES - state.minutesUsed);
}

export function selectClockLabel(state: ChapterOneState): string {
  const minutes = Math.max(0, Math.min(CHAPTER_ONE_MAX_MINUTES, state.minutesUsed));
  return `${String(12 + Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function selectCanVote(state: ChapterOneState): boolean {
  return state.solvedPuzzleIds.includes("rule-reversal") && state.status.kind === "playing";
}

export function selectAvailableDraftIds(state: ChapterOneState): DeductionPuzzleId[] {
  return (Object.keys(CHAPTER_ONE_DRAFT_SPECS) as DeductionPuzzleId[])
    .filter((puzzleId) => chapterOneDraftIsAvailable(state, puzzleId));
}

export function selectUnlockedEvidenceIds(state: ChapterOneState): ChapterOneEvidenceId[] {
  return [...state.unlockedEvidenceIds];
}

export function selectEvidenceInHand(state: ChapterOneState): ChapterOneEvidenceId[] {
  const placed = new Set(
    Object.values(state.drafts).flatMap((draft) => Object.values(draft.placements)),
  );
  return state.unlockedEvidenceIds.filter((evidenceId) => !placed.has(evidenceId));
}

export function selectDraftErrors(
  state: ChapterOneState,
  puzzleId: DeductionPuzzleId,
): ChapterOneFieldError[] {
  return state.errors.filter((error) => error.scope === puzzleId);
}

export function selectCurrentFailure(state: ChapterOneState): ChapterOneFailureId | null {
  return state.status.kind === "death" ? state.status.failureId : null;
}

export function selectChapterOneProgress(state: ChapterOneState): ChapterOneProgressView {
  const roomClueIds = CHAPTER_ONE_ROOM_CLUE_IDS.filter((clueId) => clueId !== "identity");
  return {
    observedRoomClues: roomClueIds.filter((clueId) => state.observedClueIds.includes(clueId)).length,
    totalRoomClues: roomClueIds.length,
    recordedStories: state.recordedStoryIds.length,
    challengedStories: state.challengedStoryIds.length,
    totalStories: CHAPTER_ONE_STORY_IDS.length,
    solvedDrafts: state.solvedPuzzleIds.length,
    totalDrafts: Object.keys(CHAPTER_ONE_DRAFT_SPECS).length,
  };
}

function objectiveFor(state: ChapterOneState, progress: ChapterOneProgressView): string {
  if (state.status.kind === "complete") return "九张白纸已经写下同一个名字。";
  if (state.status.kind === "death") {
    return state.status.failureId === "timeout"
      ? "座钟已经指向一点，从抽牌前重新开始。"
      : "错误的一票触发制裁；可从投票前重试。";
  }
  if (state.phase === "identity") {
    return state.cardRevealed ? "扣住身份牌，进入密闭面试房。" : "翻开只属于齐夏的身份牌。";
  }
  if (state.phase === "vote") return "在白纸上写下唯一能被百分之百确认的说谎者。";
  if (progress.observedRoomClues < progress.totalRoomClues) {
    return `观察房间并收集原始事实（${progress.observedRoomClues}/${progress.totalRoomClues}）。`;
  }
  if (progress.challengedStories < progress.totalStories) {
    return `记录并追问九名讲述者（${progress.challengedStories}/${progress.totalStories}）。`;
  }
  return `把证物与磁贴放进四页草稿（${progress.solvedDrafts}/${progress.totalDrafts}）。`;
}

export function selectChapterOneView(state: ChapterOneState): ChapterOneView {
  const progress = selectChapterOneProgress(state);
  return {
    phase: state.phase,
    objective: objectiveFor(state, progress),
    notice: state.history.at(-1)?.text ?? null,
    clockLabel: selectClockLabel(state),
    remainingMinutes: selectRemainingMinutes(state),
    urgent: selectRemainingMinutes(state) <= 15,
    canVote: selectCanVote(state),
    progress,
    availableDraftIds: selectAvailableDraftIds(state),
    evidenceInHand: selectEvidenceInHand(state),
    errors: state.errors,
    failureId: selectCurrentFailure(state),
  };
}
