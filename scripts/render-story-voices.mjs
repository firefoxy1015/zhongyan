import { createHash } from "node:crypto";
import { access, mkdir, open, readFile, unlink, writeFile } from "node:fs/promises";

import {
  STORY_VOICE_IDENTITY_REUSE,
  STORY_VOICE_LINES,
  STORY_VOICE_PROFILES,
  storyVoiceLockPayload,
} from "../app/lib/story-chapters/voice-lines.ts";

const checkOnly = process.argv.includes("--check");
const preparePending = process.argv.includes("--prepare-pending");
const repairLockedAsset = process.env.STORY_VOICE_REPAIR === "1";
const relockPending = process.env.STORY_VOICE_PENDING_RELOCK === "1";
const onlyId = process.env.STORY_VOICE_ID;
const apiKey = process.env.LINGKE_API_KEY;
if (!checkOnly && !preparePending && !apiKey) {
  throw new Error("LINGKE_API_KEY is required only by this explicit one-time render command.");
}
if (repairLockedAsset && !onlyId) {
  throw new Error("STORY_VOICE_REPAIR=1 requires one explicit STORY_VOICE_ID.");
}

const endpoint = process.env.LINGKE_TTS_URL ?? "https://api.lk888.ai/v1/media/generate";
const statusEndpoint = process.env.LINGKE_TTS_STATUS_URL ?? "https://api.lk888.ai/v1/media/status";
const outputDirectory = new URL("../public/audio/story-chapters/voice/", import.meta.url);
const lockUrl = new URL(".render.lock", outputDirectory);
const manifestUrl = new URL("../content/story-chapters-voice-manifest.json", import.meta.url);
const moduleUrl = new URL("../app/lib/story-chapters/voice-assets.ts", import.meta.url);

const existingManifest = JSON.parse(await readFile(manifestUrl, "utf8").catch(() => '{"version":2,"assets":{},"pending":{}}'));
const assets = { ...(existingManifest.assets ?? {}) };
const pending = { ...(existingManifest.pending ?? {}) };

const PENDING_STATUS = "pending-explicit-one-time-render";
const PENDING_REASON = "local-audio-not-rendered";

function sha256(data) {
  return createHash("sha256").update(data).digest("hex");
}

function inputHash(line) {
  return sha256(JSON.stringify(storyVoiceLockPayload(line)));
}

function expectedMetadata(line) {
  const profile = STORY_VOICE_PROFILES[line.speakerId];
  return {
    inputHash: inputHash(line),
    inputHashVersion: 3,
    textSha256: sha256(line.text),
    lineId: line.id,
    chapterId: line.chapterId,
    sceneId: line.sceneId,
    speakerId: line.speakerId,
    speakerLabel: profile.label,
    voiceVersion: profile.voiceVersion,
    model: profile.model,
    voiceId: profile.voiceId,
    provider: profile.provider,
    providerVoiceLabel: profile.providerVoiceLabel,
    catalogUrl: profile.catalogUrl,
    deliveryDirection: profile.deliveryDirection,
    synthesisParams: profile.synthesisParams,
    generationMode: "pre-rendered-one-time",
    locked: true,
  };
}

function expectedPendingMetadata(line) {
  const identity = { ...expectedMetadata(line) };
  delete identity.generationMode;
  delete identity.locked;
  return {
    ...identity,
    generationMode: "pending-one-time-render",
    profileLocked: true,
    status: PENDING_STATUS,
    reason: PENDING_REASON,
  };
}

function validateRegistries() {
  const voicePairs = new Map();
  for (const [speakerId, profile] of Object.entries(STORY_VOICE_PROFILES)) {
    const pair = `${profile.model}\u0000${profile.voiceId}`;
    if (voicePairs.has(pair)) {
      throw new Error(`${speakerId} reuses ${profile.model}/${profile.voiceId} from ${voicePairs.get(pair)}.`);
    }
    voicePairs.set(pair, speakerId);
    if (!profile.deliveryDirection.trim()) throw new Error(`${speakerId} has no deliveryDirection.`);
    if (!profile.voiceVersion.includes("locked")) throw new Error(`${speakerId} voiceVersion is not immutable.`);
    if (profile.provider === "volcengine-doubao") {
      if (profile.model !== "doubao-tts-2.0") throw new Error(`${speakerId} is not assigned to Doubao TTS 2.0.`);
      if (!profile.voiceId.endsWith("_uranus_bigtts") && !profile.voiceId.startsWith("saturn_")) {
        throw new Error(`${speakerId} is not assigned a TTS 2.0 Uranus/Saturn speaker.`);
      }
      if (profile.synthesisParams.voice_instruction !== profile.deliveryDirection) {
        throw new Error(`${speakerId} deliveryDirection is not sent as voice_instruction.`);
      }
      const speed = profile.synthesisParams.speed_ratio;
      if (typeof speed !== "number" || speed < 0.5 || speed > 2) throw new Error(`${speakerId} has invalid speed_ratio.`);
    }
  }

  for (const [speakerId, reuse] of Object.entries(STORY_VOICE_IDENTITY_REUSE)) {
    if (!STORY_VOICE_PROFILES[speakerId] || !reuse.source.startsWith("chapter-02:")) {
      throw new Error(`${speakerId} has an invalid cross-chapter identity reuse declaration.`);
    }
  }

  const lineIds = new Set();
  for (const line of STORY_VOICE_LINES) {
    if (lineIds.has(line.id)) throw new Error(`Duplicate story voice line ID: ${line.id}.`);
    lineIds.add(line.id);
    if (!STORY_VOICE_PROFILES[line.speakerId]) throw new Error(`${line.id} has no fixed voice profile.`);
  }
}

function assetMetadataMatches(asset, expected) {
  for (const [key, value] of Object.entries(expected)) {
    if (JSON.stringify(asset?.[key]) !== JSON.stringify(value)) return false;
  }
  return true;
}

async function verifyFile(asset) {
  if (!asset?.src || !asset?.sha256) return false;
  try {
    const data = await readFile(new URL(`../public${asset.src}`, import.meta.url));
    return data.length >= 1024 && sha256(data) === asset.sha256;
  } catch {
    return false;
  }
}

function manifestSource() {
  return `${JSON.stringify(
    {
      version: 2,
      generatedBy: "scripts/render-story-voices.mjs",
      lockPolicy: "pre-render-once-never-generate-on-click",
      pendingPolicy: "profile-locked-awaiting-explicit-one-time-render",
      inputHashVersion: 3,
      assets,
      pending,
    },
    null,
    2,
  )}\n`;
}

function moduleSource() {
  return `export interface StoryVoiceAsset {\n  src: string;\n  sha256: string;\n  bytes: number;\n  inputHash: string;\n  inputHashVersion: 3;\n  textSha256: string;\n  lineId: string;\n  chapterId: number;\n  sceneId: string;\n  speakerId: string;\n  speakerLabel: string;\n  voiceVersion: string;\n  model: string;\n  voiceId: string;\n  provider: \"volcengine-doubao\" | \"minimax-clone\";\n  providerVoiceLabel: string;\n  catalogUrl: string;\n  deliveryDirection: string;\n  synthesisParams: Readonly<Record<string, string | number | boolean>>;\n  generationMode: \"pre-rendered-one-time\";\n  locked: true;\n  supersedes?: Readonly<{ src: string; sha256: string; inputHash?: string }>;\n}\n\nexport const STORY_VOICE_ASSETS: Readonly<Partial<Record<string, StoryVoiceAsset>>> = Object.freeze(${JSON.stringify(assets, null, 2)});\n\nexport function storyVoiceAsset(lineId: string) {\n  return STORY_VOICE_ASSETS[lineId];\n}\n`;
}

async function persist() {
  await writeFile(manifestUrl, manifestSource(), "utf8");
  await writeFile(moduleUrl, moduleSource(), "utf8");
}

async function generate(line) {
  const profile = STORY_VOICE_PROFILES[line.speakerId];
  let lastError = "unknown API error";
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: profile.model,
        prompt: line.text,
        params: { voice_id: profile.voiceId, ...profile.synthesisParams },
      }),
    });
    const payload = await response.json().catch(() => null);
    const taskId = payload?.data?.task_id ?? payload?.data?.task_ids?.[0];
    if (!response.ok || !taskId) {
      lastError = `${response.status} ${payload?.message ?? payload?.error?.message ?? "missing task id"}`;
    }
    if (response.ok && taskId) {
      for (let poll = 0; poll < 80; poll += 1) {
        if (poll > 0) await new Promise((resolve) => setTimeout(resolve, 1500));
        const status = await fetch(`${statusEndpoint}?task_id=${encodeURIComponent(taskId)}`, {
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        const result = await status.json().catch(() => null);
        if (result?.state === "success" && typeof result.result_url === "string") return result.result_url;
        if (result?.is_final === true) {
          lastError = result?.error?.message ?? result?.message ?? `task ${result?.state ?? "failed"}`;
          break;
        }
      }
    }
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 2500));
  }
  throw new Error(`${line.id}: generation failed after 3 attempts (${lastError}).`);
}

async function verifyCompleteManifest() {
  if (existingManifest.version !== 2) throw new Error(`Voice manifest version ${existingManifest.version ?? "missing"} is obsolete.`);
  if (existingManifest.inputHashVersion !== 3) throw new Error("Voice manifest does not use inputHashVersion 3.");
  if (existingManifest.pendingPolicy !== "profile-locked-awaiting-explicit-one-time-render") {
    throw new Error("Voice manifest does not declare the locked pending-render policy.");
  }
  const expectedIds = new Set(STORY_VOICE_LINES.map((line) => line.id));
  const assetIds = Object.keys(assets);
  const pendingIds = Object.keys(pending);
  const overlap = assetIds.filter((id) => pending[id]);
  if (overlap.length) throw new Error(`Voice lines cannot be both locked and pending: ${overlap.join(", ")}.`);
  for (const line of STORY_VOICE_LINES) {
    const asset = assets[line.id];
    const queued = pending[line.id];
    if (asset) {
      if (!assetMetadataMatches(asset, expectedMetadata(line))) throw new Error(`${line.id}: manifest metadata or lock hash drifted.`);
      if (!(await verifyFile(asset))) throw new Error(`${line.id}: locked audio file is missing or corrupt.`);
      continue;
    }
    if (!assetMetadataMatches(queued, expectedPendingMetadata(line))) {
      throw new Error(`${line.id}: no locked file and its pending profile/input lock is missing or stale.`);
    }
    if (queued.src || queued.sha256 || queued.bytes) {
      throw new Error(`${line.id}: pending entry must not claim a generated audio file.`);
    }
  }
  const stale = [...assetIds, ...pendingIds].filter((id) => !expectedIds.has(id));
  if (stale.length) throw new Error(`Voice manifest has stale line IDs: ${stale.join(", ")}.`);
}

async function preparePendingManifest() {
  const expectedIds = new Set(STORY_VOICE_LINES.map((line) => line.id));
  const stale = [...Object.keys(assets), ...Object.keys(pending)].filter((id) => !expectedIds.has(id));
  if (stale.length) throw new Error(`Voice manifest has stale line IDs: ${stale.join(", ")}.`);

  for (const line of STORY_VOICE_LINES) {
    const current = assets[line.id];
    if (current) {
      if (!assetMetadataMatches(current, expectedMetadata(line)) || !(await verifyFile(current))) {
        throw new Error(`${line.id}: existing locked audio drifted; pending preparation cannot rewrite it.`);
      }
      delete pending[line.id];
      continue;
    }

    const expected = expectedPendingMetadata(line);
    if (pending[line.id] && !assetMetadataMatches(pending[line.id], expected) && !relockPending) {
      throw new Error(`${line.id}: pending input/profile changed; set STORY_VOICE_PENDING_RELOCK=1 only after review.`);
    }
    pending[line.id] = expected;
  }

  await persist();
}

validateRegistries();

if (checkOnly) {
  await verifyCompleteManifest();
  console.log(`Verified ${Object.keys(assets).length} immutable story voice files, ${Object.keys(pending).length} honest pending renders, and ${Object.keys(STORY_VOICE_PROFILES).length} fixed profiles.`);
  process.exit(0);
}

if (preparePending) {
  await preparePendingManifest();
  console.log(`Prepared ${Object.keys(pending).length} pending story voice lines without generating or claiming audio.`);
  process.exit(0);
}

await verifyCompleteManifest();
if (onlyId && !STORY_VOICE_LINES.some((line) => line.id === onlyId)) {
  throw new Error(`${onlyId}: unknown STORY_VOICE_ID.`);
}
if (onlyId && !repairLockedAsset && !pending[onlyId]) {
  throw new Error(`${onlyId}: line is already locked or is not in the pending queue.`);
}

await mkdir(outputDirectory, { recursive: true });
let lockHandle;
try {
  lockHandle = await open(lockUrl, "wx");
  await lockHandle.writeFile(`${JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() })}\n`, "utf8");
} catch (error) {
  if (error?.code === "EEXIST") {
    throw new Error("Another story voice render is already running (.render.lock exists). Stop it or remove a confirmed-stale lock before retrying.");
  }
  throw error;
}

try {
  const createdFiles = [];
  const stagedAssets = {};
  const renderedIds = [];
  try {
    for (const line of STORY_VOICE_LINES) {
      if (onlyId && line.id !== onlyId) continue;
      if (repairLockedAsset ? !assets[line.id] : !pending[line.id]) continue;
      const expected = expectedMetadata(line);
      const current = assets[line.id];
      if (!repairLockedAsset && !assetMetadataMatches(pending[line.id], expectedPendingMetadata(line))) {
        throw new Error(`${line.id}: pending input/profile lock drifted; run --check and review before rendering.`);
      }

      process.stdout.write(`Rendering ${line.id} (${expected.speakerLabel})... `);
      const resultUrl = await generate(line);
      const response = await fetch(resultUrl);
      if (!response.ok) throw new Error(`${line.id}: audio download failed (${response.status}).`);
      const data = Buffer.from(await response.arrayBuffer());
      if (data.length < 1024) throw new Error(`${line.id}: downloaded audio is unexpectedly small.`);
      const digest = sha256(data);
      const fileName = `${line.id}.${digest.slice(0, 12)}.mp3`;
      const fileUrl = new URL(fileName, outputDirectory);
      await writeFile(fileUrl, data);
      await access(fileUrl);
      createdFiles.push(fileUrl);
      stagedAssets[line.id] = {
        src: `/audio/story-chapters/voice/${fileName}`,
        sha256: digest,
        bytes: data.length,
        ...expected,
        ...(current?.src && current?.sha256
          ? { supersedes: { src: current.src, sha256: current.sha256, ...(current.inputHash ? { inputHash: current.inputHash } : {}) } }
          : {}),
      };
      renderedIds.push(line.id);
      process.stdout.write("done\n");
    }

    for (const lineId of renderedIds) {
      assets[lineId] = stagedAssets[lineId];
      delete pending[lineId];
    }

    await persist();
    console.log(`Locked ${Object.keys(assets).length} story voice files; ${Object.keys(pending).length} remain pending; runtime playback never calls the synthesis API.`);
  } catch (error) {
    await Promise.all(createdFiles.map((fileUrl) => unlink(fileUrl).catch(() => {})));
    throw error;
  }
} finally {
  await lockHandle.close();
  await unlink(lockUrl).catch((error) => {
    if (error?.code !== "ENOENT") throw error;
  });
}
