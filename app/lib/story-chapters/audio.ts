import { AudioMixer } from "../audio-mixer.ts";
import { STORY_BGM_ASSETS, STORY_SFX_ASSETS, type StoryBgmId, type StorySfxId } from "./audio-assets.ts";
import type { StoryChapterId } from "./types.ts";
import { storyVoiceAsset } from "./voice-assets.ts";

const STORY_CHAPTER_BGM: Readonly<Record<StoryChapterId, StoryBgmId>> = {
  3: "urban-dread",
  4: "warehouse-deception",
  5: "bear-pressure",
  6: "echo-grief",
  7: "probability-dread",
  8: "sacrifice-tension",
  9: "double-agent-clock",
  10: "infected-road",
  11: "second-cycle",
};

export function bgmForStoryChapter(chapterId: StoryChapterId): StoryBgmId {
  return STORY_CHAPTER_BGM[chapterId];
}

export class StoryAudioDirector extends AudioMixer<StoryBgmId, StorySfxId> {
  constructor() {
    super(STORY_BGM_ASSETS, STORY_SFX_ASSETS);
  }

  playVoice(lineId: string, onStart: () => void, onEnd: () => void, onError: () => void) {
    return this.speak(storyVoiceAsset(lineId)?.src, onStart, onEnd, onError);
  }
}
