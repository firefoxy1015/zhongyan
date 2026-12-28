import { AudioMixer } from "../audio-mixer.ts";
import {
  CHAPTER_TWO_BGM_ASSETS,
  CHAPTER_TWO_SFX_ASSETS,
  type ChapterTwoBgmId,
  type ChapterTwoSfxId,
} from "./audio-assets.ts";
import { chapterTwoVoiceAsset } from "./voice-assets.ts";
import type { ChapterTwoVoiceLineId } from "./voice-lines.ts";

export type { ChapterTwoBgmId, ChapterTwoSfxId } from "./audio-assets.ts";

export function nextChapterTwoAudioState(audioEnabled: boolean, muted: boolean) {
  if (!audioEnabled) return { audioEnabled: true, muted: false } as const;
  return { audioEnabled: true, muted: !muted } as const;
}

export class ChapterTwoAudioDirector extends AudioMixer<ChapterTwoBgmId, ChapterTwoSfxId> {
  constructor() {
    super(CHAPTER_TWO_BGM_ASSETS, CHAPTER_TWO_SFX_ASSETS);
  }

  playVoice(lineId: ChapterTwoVoiceLineId, onStart: () => void, onEnd: () => void, onError: () => void) {
    return this.speak(chapterTwoVoiceAsset(lineId)?.src, onStart, onEnd, onError);
  }
}
