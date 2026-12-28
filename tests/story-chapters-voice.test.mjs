import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  STORY_FIRST_RENDER_PROFILE_IDS,
  STORY_VOICE_IDENTITY_REUSE,
  STORY_VOICE_LINES,
  STORY_VOICE_PROFILES,
  VOLCENGINE_SPEAKER_CATALOG_URL,
  storyVoiceLockPayload,
} from "../app/lib/story-chapters/voice-lines.ts";
import { CHAPTER_TWO_VOICE_PROFILES } from "../app/lib/chapter-two/voice-lines.ts";
import { CHARACTER_VOICE_PROFILES } from "../app/lib/testimony-speech.ts";

function digest(data) {
  return createHash("sha256").update(data).digest("hex");
}

function diskUrl(publicPath) {
  assert.match(publicPath, /^\//);
  return new URL(`../public${publicPath}`, import.meta.url);
}

test("locks every chapter 3-11 character profile to a unique voice pair", () => {
  const profiles = Object.entries(STORY_VOICE_PROFILES);
  const speakersByVoicePair = new Map();
  for (const [speakerId, profile] of profiles) {
    const pair = `${profile.model}\u0000${profile.voiceId}`;
    speakersByVoicePair.set(pair, [...(speakersByVoicePair.get(pair) ?? []), speakerId]);
  }

  assert.equal(profiles.length, 35);
  assert.equal(speakersByVoicePair.size, profiles.length);
  assert.deepEqual(STORY_VOICE_IDENTITY_REUSE, {
    "human-snake": { source: "chapter-02:renshe" },
    "human-dragon": { source: "chapter-02:renlong" },
  });

  for (const [speakerId, profile] of profiles) {
    assert.ok(profile.label.trim(), `${speakerId} has no display label`);
    assert.match(profile.voiceVersion, /locked/);
    assert.ok(profile.deliveryDirection.length >= 24, `${speakerId} deliveryDirection is not specific`);
    assert.ok(profile.providerVoiceLabel.trim());
    assert.match(profile.catalogUrl, /^https:\/\//);

    if (profile.provider === "volcengine-doubao") {
      assert.equal(profile.model, "doubao-tts-2.0");
      assert.ok(
        profile.voiceId.endsWith("_uranus_bigtts") || profile.voiceId.startsWith("saturn_"),
        `${speakerId} is not a Doubao TTS 2.0 voice`,
      );
      assert.equal(profile.catalogUrl, VOLCENGINE_SPEAKER_CATALOG_URL);
      assert.equal(profile.synthesisParams.voice_instruction, profile.deliveryDirection);
      assert.ok(profile.synthesisParams.speed_ratio >= 0.5 && profile.synthesisParams.speed_ratio <= 2);
    }
  }
});

test("reuses the real chapter-two human-snake and human-dragon identities without inventing independent voices", () => {
  assert.equal(STORY_VOICE_PROFILES["human-snake"].model, CHAPTER_TWO_VOICE_PROFILES.renshe.model);
  assert.equal(STORY_VOICE_PROFILES["human-snake"].voiceId, CHAPTER_TWO_VOICE_PROFILES.renshe.voiceId);
  assert.equal(STORY_VOICE_PROFILES["human-snake"].deliveryDirection, CHAPTER_TWO_VOICE_PROFILES.renshe.deliveryDirection);
  assert.equal(STORY_VOICE_PROFILES["human-dragon"].model, CHAPTER_TWO_VOICE_PROFILES.renlong.model);
  assert.equal(STORY_VOICE_PROFILES["human-dragon"].voiceId, CHAPTER_TWO_VOICE_PROFILES.renlong.voiceId);
  assert.equal(STORY_VOICE_PROFILES["human-dragon"].deliveryDirection, CHAPTER_TWO_VOICE_PROFILES.renlong.deliveryDirection);
});

test("registers human-sheep as a first voiced profile rather than claiming chapter-one reuse", () => {
  assert.ok(STORY_FIRST_RENDER_PROFILE_IDS.includes("human-sheep"));
  const humanSheep = STORY_VOICE_PROFILES["human-sheep"];
  assert.equal(humanSheep.model, "doubao-tts-2.0");
  assert.match(humanSheep.voiceVersion, /first-voice/);
  for (const [speakerId, profile] of Object.entries(STORY_VOICE_PROFILES)) {
    if (speakerId === "human-sheep") continue;
    assert.notEqual(`${profile.model}\u0000${profile.voiceId}`, `${humanSheep.model}\u0000${humanSheep.voiceId}`);
  }
});

test("keeps every returning character on the exact voice identity established in chapter one", () => {
  for (const speakerId of ["qixia", "qiao", "tiantian", "lin", "li", "zhao", "han", "zhang", "xiao"]) {
    assert.equal(STORY_VOICE_PROFILES[speakerId].model, CHARACTER_VOICE_PROFILES[speakerId].model, `${speakerId} model changed`);
    assert.equal(STORY_VOICE_PROFILES[speakerId].voiceId, CHARACTER_VOICE_PROFILES[speakerId].voiceId, `${speakerId} voiceId changed`);
  }
});

test("covers every canonical dialogue line with a stable speaker profile", () => {
  const lineIds = STORY_VOICE_LINES.map((line) => line.id);
  assert.equal(STORY_VOICE_LINES.length, 114);
  assert.equal(new Set(lineIds).size, lineIds.length, "dialogue line IDs must never be reused");
  assert.deepEqual([...new Set(STORY_VOICE_LINES.map((line) => line.chapterId))].sort((a, b) => a - b), [3, 4, 5, 6, 7, 8, 9, 10, 11]);

  for (const line of STORY_VOICE_LINES) {
    assert.ok(STORY_VOICE_PROFILES[line.speakerId], `${line.id} has no speaker profile`);
    assert.ok(line.text.trim(), `${line.id} has no synthesis text`);
    assert.ok(line.sceneId.startsWith(`c${String(line.chapterId)}`), `${line.id} has a mismatched scene`);
  }
});

test("generic voice manifest locks all 114 lines to verified local audio", async () => {
  const manifest = JSON.parse(await readFile(new URL("../content/story-chapters-voice-manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.version, 2);
  assert.equal(manifest.inputHashVersion, 3);
  assert.equal(manifest.lockPolicy, "pre-render-once-never-generate-on-click");
  assert.equal(manifest.pendingPolicy, "profile-locked-awaiting-explicit-one-time-render");
  const lockedIds = Object.keys(manifest.assets);
  const pendingIds = Object.keys(manifest.pending);
  assert.equal(lockedIds.length, 114);
  assert.equal(pendingIds.length, 0);
  assert.equal(new Set([...lockedIds, ...pendingIds]).size, lockedIds.length + pendingIds.length, "line cannot be locked and pending");
  assert.deepEqual([...lockedIds, ...pendingIds].sort(), STORY_VOICE_LINES.map((line) => line.id).sort());
  assert.deepEqual(
    STORY_VOICE_LINES.filter((line) => line.chapterId <= 8).map((line) => line.id).sort(),
    lockedIds.filter((id) => STORY_VOICE_LINES.find((line) => line.id === id)?.chapterId <= 8).sort(),
    "the existing 77 chapter 3-8 locks must never be downgraded to pending",
  );

  for (const line of STORY_VOICE_LINES) {
    const profile = STORY_VOICE_PROFILES[line.speakerId];
    const asset = manifest.assets[line.id];
    const pending = manifest.pending[line.id];
    const entry = asset ?? pending;
    assert.ok(entry, `${line.id} has neither a locked file nor an honest pending record`);
    assert.equal(entry.inputHashVersion, 3);
    assert.equal(entry.inputHash, digest(JSON.stringify(storyVoiceLockPayload(line))));
    assert.equal(entry.textSha256, digest(line.text));
    assert.equal(entry.lineId, line.id);
    assert.equal(entry.chapterId, line.chapterId);
    assert.equal(entry.sceneId, line.sceneId);
    assert.equal(entry.speakerId, line.speakerId);
    assert.equal(entry.speakerLabel, profile.label);
    assert.equal(entry.voiceVersion, profile.voiceVersion);
    assert.equal(entry.model, profile.model);
    assert.equal(entry.voiceId, profile.voiceId);
    assert.equal(entry.deliveryDirection, profile.deliveryDirection);
    assert.deepEqual(entry.synthesisParams, profile.synthesisParams);

    if (!asset) {
      assert.equal(pending.generationMode, "pending-one-time-render");
      assert.equal(pending.profileLocked, true);
      assert.equal(pending.status, "pending-explicit-one-time-render");
      assert.equal(pending.reason, "local-audio-not-rendered");
      assert.equal(pending.src, undefined);
      assert.equal(pending.sha256, undefined);
      assert.equal(pending.bytes, undefined);
      continue;
    }

    assert.equal(asset.inputHashVersion, 3);
    assert.equal(asset.generationMode, "pre-rendered-one-time");
    assert.equal(asset.locked, true);

    const data = await readFile(diskUrl(asset.src));
    assert.ok(data.length >= 1024);
    assert.equal(asset.bytes, data.length);
    assert.equal(asset.sha256, digest(data));
  }
});

test("voice synthesis is an explicit build step, never a click-time runtime request", async () => {
  const script = await readFile(new URL("../scripts/render-story-voices.mjs", import.meta.url), "utf8");
  const runtime = await readFile(new URL("../app/lib/story-chapters/audio.ts", import.meta.url), "utf8");

  assert.match(script, /LINGKE_API_KEY is required only by this explicit one-time render command/);
  assert.match(script, /pre-render-once-never-generate-on-click/);
  assert.match(script, /--prepare-pending/);
  assert.match(script, /pending-explicit-one-time-render/);
  assert.match(script, /STORY_VOICE_REPAIR/);
  assert.match(script, /open\(lockUrl, "wx"\)/);
  assert.match(script, /Another story voice render is already running/);
  assert.match(script, /const stagedAssets = \{\}/);
  assert.match(script, /Promise\.all\(createdFiles\.map/);
  assert.doesNotMatch(runtime, /api\.lk888\.ai|media\/generate|LINGKE_API_KEY/);
});
