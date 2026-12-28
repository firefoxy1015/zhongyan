import type { DeductionPuzzleId, RoomClueId } from "../deduction-game.ts";

export type ChapterOneCharacterId =
  | "tiantian"
  | "qiao"
  | "xiao"
  | "zhao"
  | "han"
  | "zhang"
  | "li"
  | "lin"
  | "qixia";

export type ChapterOneEvidenceId =
  | "rule-exclusive-liar"
  | "host-story"
  | "tiantian-terminal"
  | "qiao-money"
  | "qiao-terminal"
  | "xiao-terminal"
  | "zhao-terminal"
  | "han-terminal"
  | "zhang-money"
  | "zhang-trial"
  | "zhang-terminal"
  | "li-money"
  | "li-stakeout"
  | "li-terminal"
  | "lin-terminal"
  | "qixia-money"
  | "qixia-terminal"
  | "room:identity"
  | "room:wall-grid"
  | "room:clock"
  | "room:occupants"
  | "room:air-rate"
  | "room:headless-body";

export type ChapterOneDraftItemId = ChapterOneEvidenceId | `tile:${string}`;

export type ChapterOnePhase = "identity" | "investigation" | "deduction" | "vote" | "result";
export type ChapterOneCheckpoint = "identity" | "investigation" | "deduction" | "vote";
export type ChapterOneFailureId = "timeout" | "wrong-vote";

export type ChapterOneStatus =
  | { kind: "playing" }
  | { kind: "death"; failureId: ChapterOneFailureId }
  | { kind: "complete" };

export interface ChapterOneFieldError {
  scope: DeductionPuzzleId | "challenge" | "vote";
  fieldId: string;
  code: string;
  message: string;
  clockCost?: number;
}

export interface ChapterOneHistoryEntry {
  id: string;
  kind: "observation" | "testimony" | "challenge" | "deduction" | "warning" | "result";
  text: string;
}

export interface ChapterOneDraftState {
  placements: Record<string, ChapterOneDraftItemId>;
  attempts: number;
  failedFingerprints: string[];
}

export interface ChapterOneState {
  schemaVersion: 1;
  phase: ChapterOnePhase;
  checkpoint: ChapterOneCheckpoint;
  status: ChapterOneStatus;
  cardRevealed: boolean;
  minutesUsed: number;
  observedClueIds: RoomClueId[];
  recordedStoryIds: ChapterOneCharacterId[];
  challengedStoryIds: ChapterOneCharacterId[];
  rejectedChallengeKeys: string[];
  unlockedEvidenceIds: ChapterOneEvidenceId[];
  drafts: Record<DeductionPuzzleId, ChapterOneDraftState>;
  solvedPuzzleIds: DeductionPuzzleId[];
  errors: ChapterOneFieldError[];
  selectedVoteTarget: string | null;
  history: ChapterOneHistoryEntry[];
}

export type ChapterOneAction =
  | { type: "RESTORE"; state: unknown }
  | { type: "REVEAL_IDENTITY" }
  | { type: "ENTER_ROOM" }
  | { type: "RECORD_OBSERVATION"; clueId: RoomClueId }
  | { type: "RECORD_TESTIMONY"; storyId: ChapterOneCharacterId }
  | { type: "CHALLENGE_STORY"; storyId: ChapterOneCharacterId; option: string }
  | {
      type: "PLACE_DRAFT_ITEM";
      puzzleId: DeductionPuzzleId;
      slotId: string;
      itemId: ChapterOneDraftItemId;
    }
  | { type: "REMOVE_DRAFT_ITEM"; puzzleId: DeductionPuzzleId; slotId: string }
  | { type: "SUBMIT_DRAFT"; puzzleId: DeductionPuzzleId }
  | { type: "OPEN_VOTE" }
  | { type: "SELECT_VOTE"; targetId: string }
  | { type: "SUBMIT_VOTE" }
  | { type: "RETRY_CHECKPOINT" }
  | { type: "RESET_CHAPTER" };

export interface ChapterOneDraftOption {
  id: ChapterOneDraftItemId;
  label: string;
}

export interface ChapterOneDraftSlotSpec {
  id: string;
  label: string;
  kind: "evidence" | "tile";
  answerItemId: ChapterOneDraftItemId;
  options?: readonly ChapterOneDraftOption[];
}

export interface ChapterOneDraftSpec {
  id: DeductionPuzzleId;
  tab: string;
  title: string;
  instruction: string;
  slots: readonly ChapterOneDraftSlotSpec[];
  requiredEvidenceIds: readonly ChapterOneEvidenceId[];
  requiredSolvedPuzzleIds: readonly DeductionPuzzleId[];
  success: string;
}
