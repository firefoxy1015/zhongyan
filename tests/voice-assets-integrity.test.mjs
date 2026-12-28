import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { LIAR_GAME } from "../app/lib/liar-game.ts";
import {
  CHAPTER_TWO_VOICE_INPUT_HASH_VERSION,
  CHAPTER_TWO_VOICE_LINES,
  CHAPTER_TWO_VOICE_PROFILES,
  CHAPTER_TWO_VOICE_VERSIONS,
  chapterTwoVoiceLockPayload,
} from "../app/lib/chapter-two/voice-lines.ts";
import { CHAPTER_TWO_VOICE_ASSETS } from "../app/lib/chapter-two/voice-assets.ts";
import {
  BLOCKED_CHAPTER_TWO_VOICE_MIGRATIONS,
  RESOLVED_CHAPTER_TWO_VOICE_MIGRATIONS,
  auditChapterTwoVoiceCollisions,
} from "../app/lib/chapter-two/voice-audit.ts";
import {
  CHARACTER_VOICE_PROFILES,
  FIRST_CHAPTER_VOICE_INPUT_HASH_VERSION,
  FOLLOW_UP_SPEAKER_ID,
  firstChapterVoiceLockPayload,
} from "../app/lib/testimony-speech.ts";
import { VOICE_ASSETS } from "../app/lib/voice-assets.ts";

const root = path.resolve(import.meta.dirname, "..");

function digest(data) {
  return createHash("sha256").update(data).digest("hex");
}

function publicFile(publicPath) {
  assert.match(publicPath, /^\//);
  return path.join(root, "public", ...publicPath.slice(1).split("/"));
}

test("locks every first-chapter subtitle and complete voice profile to local bytes", async () => {
  const manifest = JSON.parse(await readFile(path.join(root, "content/chapter-01-voice-manifest.json"), "utf8"));
  const lines = LIAR_GAME.stories.flatMap((story) => [
    {
      key: `${story.id}:testimony`,
      characterId: story.id,
      speakerId: story.id,
      kind: "testimony",
      text: story.testimony,
    },
    {
      key: `${story.id}:followUp`,
      characterId: story.id,
      speakerId: FOLLOW_UP_SPEAKER_ID,
      kind: "followUp",
      text: story.selfReflection ?? story.followUp,
    },
  ]);

  assert.equal(manifest.version, 2);
  assert.equal(manifest.inputHashVersion, FIRST_CHAPTER_VOICE_INPUT_HASH_VERSION);
  assert.equal(manifest.lockPolicy, "pre-render-once-never-generate-on-click");
  assert.deepEqual(Object.keys(manifest.assets).sort(), lines.map((line) => line.key).sort());
  assert.deepEqual(Object.keys(VOICE_ASSETS).sort(), lines.map((line) => line.key).sort());

  for (const line of lines) {
    assert.ok(line.text, `${line.key} has no subtitle`);
    const profile = CHARACTER_VOICE_PROFILES[line.speakerId];
    const asset = VOICE_ASSETS[line.key];
    assert.deepEqual(asset, manifest.assets[line.key]);
    assert.equal(asset.inputHashVersion, FIRST_CHAPTER_VOICE_INPUT_HASH_VERSION);
    assert.equal(asset.inputHash, digest(JSON.stringify(firstChapterVoiceLockPayload(line))));
    assert.equal(asset.textSha256, digest(line.text));
    assert.equal(asset.speakerId, line.speakerId);
    assert.equal(asset.model, profile.model);
    assert.equal(asset.voiceId, profile.voiceId);
    assert.equal(asset.voiceVersion, profile.voiceVersion);
    assert.equal(asset.deliveryDirection, profile.deliveryDirection);
    assert.deepEqual(asset.synthesisParams, "synthesisParams" in profile ? profile.synthesisParams : {});
    const data = await readFile(publicFile(asset.src));
    assert.equal(asset.bytes, data.length);
    assert.equal(asset.sha256, digest(data));
    assert.match(asset.src, /^\/audio\/chapter-01\/voice\/.+\.[a-f0-9]{12}\.mp3$/);
  }
});

test("records the completed chapter-two collision migrations and keeps every voice pair unique", () => {
  assert.deepEqual(auditChapterTwoVoiceCollisions(), []);
  assert.deepEqual(BLOCKED_CHAPTER_TWO_VOICE_MIGRATIONS, []);
  assert.equal(
    new Set(Object.values(CHAPTER_TWO_VOICE_PROFILES).map((profile) => `${profile.model}\u0000${profile.voiceId}`)).size,
    Object.keys(CHAPTER_TWO_VOICE_PROFILES).length,
  );
  assert.deepEqual(
    RESOLVED_CHAPTER_TWO_VOICE_MIGRATIONS.map((migration) => ({
      speakerId: migration.speakerId,
      previouslyCollidedWith: migration.previouslyCollidedWith,
      lineIds: [...migration.lineIds],
      resolvedVoiceId: migration.resolvedVoiceId,
      resolvedVoiceVersion: migration.resolvedVoiceVersion,
      resolution: migration.resolution,
    })),
    [
      {
        speakerId: "renshe",
        previouslyCollidedWith: "zhao",
        lineIds: ["c02-renshe-001", "c02-renshe-002", "c02-renshe-003", "c02-renshe-004"],
        resolvedVoiceId: "zh_male_gaolengchenwen_uranus_bigtts",
        resolvedVoiceVersion: "renshe-locked-v2",
        resolution: "regenerated-distinct-voice",
      },
      {
        speakerId: "renlong",
        previouslyCollidedWith: "li",
        lineIds: ["c02-renlong-001", "c02-renlong-002", "c02-renlong-003"],
        resolvedVoiceId: "zh_male_cixingjieshuonan_uranus_bigtts",
        resolvedVoiceVersion: "renlong-locked-v2",
        resolution: "regenerated-distinct-voice",
      },
    ],
  );
});

test("locks every chapter-two subtitle, voice profile and local file hash", async () => {
  const manifest = JSON.parse(await readFile(path.join(root, "content/chapter-02-voice-manifest.json"), "utf8"));
  assert.equal(manifest.version, 2);
  assert.equal(manifest.inputHashVersion, CHAPTER_TWO_VOICE_INPUT_HASH_VERSION);
  assert.equal(manifest.lockPolicy, "pre-render-once-never-generate-on-click");
  assert.deepEqual(Object.keys(manifest.assets).sort(), CHAPTER_TWO_VOICE_LINES.map((line) => line.id).sort());

  for (const line of CHAPTER_TWO_VOICE_LINES) {
    const profile = CHAPTER_TWO_VOICE_PROFILES[line.speakerId];
    const asset = CHAPTER_TWO_VOICE_ASSETS[line.id];
    assert.ok(asset, `${line.id} has no locked voice`);
    assert.deepEqual(asset, manifest.assets[line.id]);
    assert.equal(asset.inputHashVersion, CHAPTER_TWO_VOICE_INPUT_HASH_VERSION);
    assert.equal(asset.inputHash, digest(JSON.stringify(chapterTwoVoiceLockPayload(line))));
    assert.equal(asset.textSha256, digest(line.text));
    assert.equal(asset.speakerId, line.speakerId);
    assert.equal(asset.model, profile.model);
    assert.equal(asset.voiceId, profile.voiceId);
    assert.equal(asset.voiceVersion, CHAPTER_TWO_VOICE_VERSIONS[line.speakerId]);
    assert.equal(asset.deliveryDirection, profile.deliveryDirection);
    assert.deepEqual(asset.synthesisParams, "synthesisParams" in profile ? profile.synthesisParams : {});
    const data = await readFile(publicFile(asset.src));
    assert.equal(asset.bytes, data.length);
    assert.equal(asset.sha256, digest(data));
    assert.match(asset.src, /^\/audio\/chapter-02\/voice\/.+\.[a-f0-9]{12}\.mp3$/);
  }

  const referenced = Object.values(manifest.assets).map((asset) => path.basename(asset.src)).sort();
  const onDisk = (await readdir(path.join(root, "public/audio/chapter-02/voice"), { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".mp3"))
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(onDisk, referenced);
});

test("uses the common story manifest as the only current source and leaves no voice orphan", async () => {
  const manifest = JSON.parse(await readFile(path.join(root, "content/story-chapters-voice-manifest.json"), "utf8"));
  const legacy = JSON.parse(await readFile(path.join(root, "content/chapter-03-05-voice-manifest.json"), "utf8"));
  assert.equal(manifest.version, 2);
  assert.equal(legacy.status, "legacy-pointer");
  assert.equal(legacy.supersededBy, "content/story-chapters-voice-manifest.json");

  const referenced = Object.values(manifest.assets).map((asset) => path.basename(asset.src)).sort();
  const onDisk = (await readdir(path.join(root, "public/audio/story-chapters/voice"), { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".mp3"))
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(onDisk, referenced);
});
