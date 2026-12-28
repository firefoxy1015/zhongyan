import {
  CHAPTER_TWO_VOICE_LINES,
  CHAPTER_TWO_VOICE_PROFILES,
  type ChapterTwoVoiceLineId,
  type ChapterTwoVoiceSpeakerId,
} from "./voice-lines.ts";

export interface ChapterTwoVoiceCollision {
  model: string;
  voiceId: string;
  speakerIds: readonly ChapterTwoVoiceSpeakerId[];
}

export interface ResolvedChapterTwoVoiceMigration {
  speakerId: "renshe" | "renlong";
  previouslyCollidedWith: "zhao" | "li";
  lineIds: readonly ChapterTwoVoiceLineId[];
  resolvedVoiceId: string;
  resolvedVoiceVersion: string;
  resolution: "regenerated-distinct-voice";
}

export function auditChapterTwoVoiceCollisions(): readonly ChapterTwoVoiceCollision[] {
  const pairToSpeakers = new Map<string, { model: string; voiceId: string; speakerIds: ChapterTwoVoiceSpeakerId[] }>();
  for (const [speakerId, profile] of Object.entries(CHAPTER_TWO_VOICE_PROFILES) as [ChapterTwoVoiceSpeakerId, typeof CHAPTER_TWO_VOICE_PROFILES[ChapterTwoVoiceSpeakerId]][]) {
    const pair = `${profile.model}\u0000${profile.voiceId}`;
    const entry = pairToSpeakers.get(pair) ?? { model: profile.model, voiceId: profile.voiceId, speakerIds: [] };
    entry.speakerIds.push(speakerId);
    pairToSpeakers.set(pair, entry);
  }
  return [...pairToSpeakers.values()]
    .filter((entry) => entry.speakerIds.length > 1)
    .map((entry) => Object.freeze({ ...entry, speakerIds: Object.freeze([...entry.speakerIds]) }));
}

function lineIdsFor(speakerId: "renshe" | "renlong") {
  return Object.freeze(CHAPTER_TWO_VOICE_LINES.filter((line) => line.speakerId === speakerId).map((line) => line.id));
}

export const BLOCKED_CHAPTER_TWO_VOICE_MIGRATIONS: readonly never[] = Object.freeze([]);

export const RESOLVED_CHAPTER_TWO_VOICE_MIGRATIONS: readonly ResolvedChapterTwoVoiceMigration[] = Object.freeze([
  Object.freeze({
    speakerId: "renshe",
    previouslyCollidedWith: "zhao",
    lineIds: lineIdsFor("renshe"),
    resolvedVoiceId: CHAPTER_TWO_VOICE_PROFILES.renshe.voiceId,
    resolvedVoiceVersion: "renshe-locked-v2",
    resolution: "regenerated-distinct-voice",
  }),
  Object.freeze({
    speakerId: "renlong",
    previouslyCollidedWith: "li",
    lineIds: lineIdsFor("renlong"),
    resolvedVoiceId: CHAPTER_TWO_VOICE_PROFILES.renlong.voiceId,
    resolvedVoiceVersion: "renlong-locked-v2",
    resolution: "regenerated-distinct-voice",
  }),
]);
