import { chapterTwoVoiceAsset } from "../../lib/chapter-two/voice-assets";
import { CHAPTER_TWO_VOICE_LINES, CHAPTER_TWO_VOICE_PROFILES } from "../../lib/chapter-two/voice-lines";
import type { ChapterTwoState } from "../../lib/chapter-two/types";
import type { Line } from "../../game/Adventure";

const SCENE_ORDER = [
  "aftermath",
  "hometown-map",
  "shield-assembly",
  "harpoon-rescue",
  "sky-death",
  "yes-no",
  "zodiac-corridor",
  "termination-reveal",
  "complete",
] as const;

function isUnlocked(state: ChapterTwoState, line: typeof CHAPTER_TWO_VOICE_LINES[number]) {
  const currentIndex = SCENE_ORDER.indexOf(state.scene as typeof SCENE_ORDER[number]);
  const lineIndex = SCENE_ORDER.indexOf(line.scene as typeof SCENE_ORDER[number]);
  if (lineIndex < currentIndex) return true;
  if (lineIndex > currentIndex) return false;

  if (line.scene === "aftermath") {
    return line.id === "c02-qiao-002"
      ? state.observedIds.includes("mask-writing")
      : state.solvedPuzzleIds.includes("aftermath");
  }
  if (line.scene === "hometown-map") return state.solvedPuzzleIds.includes("hometown-map");
  if (line.scene === "shield-assembly") return state.solvedPuzzleIds.includes("shield-assembly");
  if (line.scene === "harpoon-rescue") {
    return line.id === "c02-qixia-004" || state.solvedPuzzleIds.includes("harpoon-rescue");
  }
  if (line.scene === "sky-death") return state.solvedPuzzleIds.includes("sky-death");
  if (line.scene === "yes-no") {
    return !["c02-qixia-006", "c02-renshe-004"].includes(line.id)
      || state.solvedPuzzleIds.includes("yes-no");
  }
  if (line.scene === "zodiac-corridor") {
    if (line.id === "c02-renlong-003") return state.narrativeBeat >= 4;
    if (line.speakerId === "renlong") return state.narrativeBeat >= 3;
    return state.narrativeBeat >= 5;
  }
  return true;
}

export function dialogueFor(state: ChapterTwoState): Line[] {
  return CHAPTER_TWO_VOICE_LINES.filter(line => isUnlocked(state,line)).map(line => ({
    id: line.id, who: CHAPTER_TWO_VOICE_PROFILES[line.speakerId].label,
    text: line.text, src: chapterTwoVoiceAsset(line.id)?.src,
  }));
}

const cues: Partial<Record<ChapterTwoState["scene"], string[]>> = {
  "hometown-map": ["c02-qixia-001","c02-qiao-001","c02-qiao-002"],
  "shield-assembly": ["c02-qixia-002"],
  "harpoon-rescue": ["c02-qixia-003","c02-li-001","c02-qixia-004"],
  "sky-death": ["c02-lin-001","c02-qiao-003"],
  "yes-no": ["c02-qixia-005","c02-qiao-004","c02-renshe-001","c02-renshe-002","c02-xiao-001","c02-renshe-003","c02-qiao-005"],
  complete: ["c02-qiao-006"],
};

export function currentDialogue(state: ChapterTwoState) {
  const active = state.scene === "zodiac-corridor"
    ? [["c02-qixia-006","c02-renshe-004"],[],[],["c02-renlong-001","c02-renlong-002"],["c02-renlong-003"],["c02-qixia-007"]][state.narrativeBeat]
    : cues[state.scene];
  const available=dialogueFor(state);
  return (active ?? []).flatMap(id=>available.filter(line=>line.id===id));
}
