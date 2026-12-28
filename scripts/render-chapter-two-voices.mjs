import { createHash } from "node:crypto";
import { access, mkdir, open, readFile, unlink, writeFile } from "node:fs/promises";

import {
  CHAPTER_TWO_VOICE_INPUT_HASH_VERSION,
  CHAPTER_TWO_VOICE_LINES,
  CHAPTER_TWO_VOICE_PROFILES,
  CHAPTER_TWO_VOICE_VERSIONS,
  chapterTwoVoiceLockPayload,
} from "../app/lib/chapter-two/voice-lines.ts";
import {
  BLOCKED_CHAPTER_TWO_VOICE_MIGRATIONS,
  auditChapterTwoVoiceCollisions,
} from "../app/lib/chapter-two/voice-audit.ts";

const checkOnly = process.argv.includes("--check");
const migrateLocks = process.argv.includes("--migrate-locks");
const repairLockedAsset = process.env.CHAPTER_TWO_VOICE_REPAIR === "1";
const onlyId = process.env.CHAPTER_TWO_VOICE_ID;
const apiKey = process.env.LINGKE_API_KEY;

const endpoint = process.env.LINGKE_TTS_URL ?? "https://api.lk888.ai/v1/media/generate";
const statusEndpoint = process.env.LINGKE_TTS_STATUS_URL ?? "https://api.lk888.ai/v1/media/status";
const outputDirectory = new URL("../public/audio/chapter-02/voice/", import.meta.url);
const lockUrl = new URL(".render.lock", outputDirectory);
const manifestUrl = new URL("../content/chapter-02-voice-manifest.json", import.meta.url);
const moduleUrl = new URL("../app/lib/chapter-two/voice-assets.ts", import.meta.url);

const selectedLines = CHAPTER_TWO_VOICE_LINES.filter((line) => !onlyId || line.id === onlyId);
if (onlyId && selectedLines.length === 0) throw new Error(`Unknown CHAPTER_TWO_VOICE_ID: ${onlyId}.`);

function sha256(data) {
  return createHash("sha256").update(data).digest("hex");
}

function inputHash(line) {
  return sha256(JSON.stringify(chapterTwoVoiceLockPayload(line)));
}

function legacyInputHash(line) {
  return sha256(`${line.speakerId}\n${CHAPTER_TWO_VOICE_VERSIONS[line.speakerId]}\n${line.text}`);
}

function expectedMetadata(line) {
  const profile = CHAPTER_TWO_VOICE_PROFILES[line.speakerId];
  return {
    inputHash: inputHash(line),
    inputHashVersion: CHAPTER_TWO_VOICE_INPUT_HASH_VERSION,
    textSha256: sha256(line.text),
    lineId: line.id,
    sceneId: line.scene,
    sourceRef: line.sourceRef,
    speakerId: line.speakerId,
    speakerLabel: profile.label,
    voiceVersion: CHAPTER_TWO_VOICE_VERSIONS[line.speakerId],
    model: profile.model,
    voiceId: profile.voiceId,
    deliveryDirection: profile.deliveryDirection,
    synthesisParams: "synthesisParams" in profile ? profile.synthesisParams : {},
    generationMode: "pre-rendered-one-time",
    locked: true,
  };
}

function metadataMatches(asset, expected) {
  for (const [key, value] of Object.entries(expected)) {
    if (JSON.stringify(asset?.[key]) !== JSON.stringify(value)) return false;
  }
  return true;
}

async function readVerifiedFile(asset) {
  if (!asset?.src?.startsWith("/audio/chapter-02/voice/") || !asset?.sha256) return null;
  try {
    const data = await readFile(new URL(`../public${asset.src}`, import.meta.url));
    if (data.length < 1024 || sha256(data) !== asset.sha256) return null;
    return data;
  } catch {
    return null;
  }
}

function canMigrateLegacyAsset(line, asset, data) {
  return Boolean(
    data
    && asset?.inputHash === legacyInputHash(line)
    && asset?.speakerId === line.speakerId
    && asset?.voiceVersion === CHAPTER_TWO_VOICE_VERSIONS[line.speakerId]
    && asset?.model === CHAPTER_TWO_VOICE_PROFILES[line.speakerId].model,
  );
}

function validateVoiceRegistry() {
  for (const [speakerId, profile] of Object.entries(CHAPTER_TWO_VOICE_PROFILES)) {
    if (!profile.deliveryDirection.trim()) throw new Error(`${speakerId} has no deliveryDirection.`);
    if (!/-(?:locked|clone)-v\d+$/.test(CHAPTER_TWO_VOICE_VERSIONS[speakerId])) {
      throw new Error(`${speakerId} voiceVersion is not immutable.`);
    }
  }

  const actual = auditChapterTwoVoiceCollisions().map((collision) => (
    `${collision.model}\u0000${collision.voiceId}\u0000${[...collision.speakerIds].sort().join(",")}`
  )).sort();
  const expected = BLOCKED_CHAPTER_TWO_VOICE_MIGRATIONS.map((migration) => {
    const profile = CHAPTER_TWO_VOICE_PROFILES[migration.speakerId];
    return `${profile.model}\u0000${profile.voiceId}\u0000${[migration.speakerId, migration.collidesWith].sort().join(",")}`;
  }).sort();
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`Chapter-two voice collision audit drifted: ${JSON.stringify(actual)}.`);
  }
}

function manifestSource(assets) {
  return `${JSON.stringify(
    {
      version: 2,
      generatedBy: "scripts/render-chapter-two-voices.mjs",
      lockPolicy: "pre-render-once-never-generate-on-click",
      inputHashVersion: CHAPTER_TWO_VOICE_INPUT_HASH_VERSION,
      assets,
    },
    null,
    2,
  )}\n`;
}

function moduleSource(assets) {
  return `import type { ChapterTwoVoiceLineId, ChapterTwoVoiceSpeakerId } from "./voice-lines.ts";\n\nexport const CHAPTER_TWO_VOICE_ASSET_INPUT_HASH_VERSION = ${CHAPTER_TWO_VOICE_INPUT_HASH_VERSION} as const;\n\nexport interface ChapterTwoVoiceAsset {\n  src: string;\n  sha256: string;\n  bytes: number;\n  inputHash: string;\n  inputHashVersion: typeof CHAPTER_TWO_VOICE_ASSET_INPUT_HASH_VERSION;\n  textSha256: string;\n  lineId: ChapterTwoVoiceLineId;\n  sceneId: string;\n  sourceRef: Readonly<{ chapter: number; lineStart: number; lineEnd: number }>;\n  speakerId: ChapterTwoVoiceSpeakerId;\n  speakerLabel: string;\n  voiceVersion: string;\n  model: string;\n  voiceId: string;\n  deliveryDirection: string;\n  synthesisParams: Readonly<Record<string, string | number | boolean>>;\n  generationMode: "pre-rendered-one-time";\n  locked: true;\n  supersedes?: Readonly<{ src: string; sha256: string; inputHash?: string }>;\n}\n\n// Generated by scripts/render-chapter-two-voices.mjs. Runtime playback never synthesizes on click.\nexport const CHAPTER_TWO_VOICE_ASSETS: Readonly<Partial<Record<ChapterTwoVoiceLineId, ChapterTwoVoiceAsset>>> = Object.freeze(${JSON.stringify(assets, null, 2)});\n\nexport function chapterTwoVoiceAsset(lineId: ChapterTwoVoiceLineId) {\n  return CHAPTER_TWO_VOICE_ASSETS[lineId];\n}\n`;
}

async function persist(assets) {
  await writeFile(manifestUrl, manifestSource(assets), "utf8");
  await writeFile(moduleUrl, moduleSource(assets), "utf8");
}

async function generate(line) {
  if (!apiKey) {
    throw new Error(`${line.id} needs synthesis. Export LINGKE_API_KEY for this explicit one-time render command.`);
  }
  const profile = CHAPTER_TWO_VOICE_PROFILES[line.speakerId];
  let lastError = "unknown API error";
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: profile.model,
        prompt: line.text,
        params: { voice_id: profile.voiceId, ...("synthesisParams" in profile ? profile.synthesisParams : {}) },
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

async function verifyCompleteManifest(manifest, assets) {
  if (manifest.version !== 2) throw new Error(`Voice manifest version ${manifest.version ?? "missing"} is obsolete.`);
  if (manifest.inputHashVersion !== CHAPTER_TWO_VOICE_INPUT_HASH_VERSION) {
    throw new Error(`Voice manifest inputHashVersion must be ${CHAPTER_TWO_VOICE_INPUT_HASH_VERSION}.`);
  }
  const expectedIds = new Set(CHAPTER_TWO_VOICE_LINES.map((line) => line.id));
  const staleIds = Object.keys(assets).filter((id) => !expectedIds.has(id));
  if (staleIds.length) throw new Error(`Voice manifest has stale line IDs: ${staleIds.join(", ")}.`);
  for (const line of CHAPTER_TWO_VOICE_LINES) {
    const asset = assets[line.id];
    if (!metadataMatches(asset, expectedMetadata(line))) throw new Error(`${line.id}: metadata or input hash drifted.`);
    if (!(await readVerifiedFile(asset))) throw new Error(`${line.id}: local audio file is missing or corrupt.`);
  }
}

validateVoiceRegistry();
const existingManifest = JSON.parse(await readFile(manifestUrl, "utf8").catch(() => '{"version":2,"assets":{}}'));
const assets = { ...(existingManifest.assets ?? {}) };

if (checkOnly) {
  await verifyCompleteManifest(existingManifest, assets);
  console.log(`Verified ${CHAPTER_TWO_VOICE_LINES.length} immutable chapter-two voice files.`);
  process.exit(0);
}

await mkdir(outputDirectory, { recursive: true });
let lockHandle;
try {
  lockHandle = await open(lockUrl, "wx");
  await lockHandle.writeFile(`${JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() })}\n`, "utf8");
} catch (error) {
  if (error?.code === "EEXIST") throw new Error("Another chapter-two voice render is already running.");
  throw error;
}

try {
  const pending = [];
  for (const line of selectedLines) {
    const expected = expectedMetadata(line);
    const current = assets[line.id];
    const currentData = await readVerifiedFile(current);
    if (metadataMatches(current, expected) && currentData) {
      console.log(`Keeping ${line.id}.`);
      continue;
    }
    if (migrateLocks && canMigrateLegacyAsset(line, current, currentData)) {
      assets[line.id] = { src: current.src, sha256: current.sha256, bytes: currentData.length, ...expected };
      console.log(`Migrating lock metadata for ${line.id}.`);
      continue;
    }
    if (current && !repairLockedAsset) {
      throw new Error(`${line.id}: locked text, voice profile, parameters, or file changed; set CHAPTER_TWO_VOICE_REPAIR=1 only for a reviewed migration.`);
    }
    pending.push({ line, expected, current });
  }

  if (pending.length > 0 && !apiKey) {
    throw new Error(`${pending.map(({ line }) => line.id).join(", ")} need synthesis. Export LINGKE_API_KEY; no manifest changes were written.`);
  }

  const createdFiles = [];
  try {
    for (const { line, expected, current } of pending) {
      process.stdout.write(`Rendering ${line.id} (${expected.speakerLabel})... `);
      const resultUrl = await generate(line);
      const audioResponse = await fetch(resultUrl);
      if (!audioResponse.ok) throw new Error(`${line.id}: audio download failed (${audioResponse.status}).`);
      const data = Buffer.from(await audioResponse.arrayBuffer());
      if (data.length < 1024) throw new Error(`${line.id}: downloaded audio is unexpectedly small.`);
      const digest = sha256(data);
      const fileName = `${line.id}.${digest.slice(0, 12)}.mp3`;
      const fileUrl = new URL(fileName, outputDirectory);
      await writeFile(fileUrl, data);
      await access(fileUrl);
      createdFiles.push(fileUrl);
      assets[line.id] = {
        src: `/audio/chapter-02/voice/${fileName}`,
        sha256: digest,
        bytes: data.length,
        ...expected,
        ...(current?.src && current?.sha256
          ? { supersedes: { src: current.src, sha256: current.sha256, ...(current.inputHash ? { inputHash: current.inputHash } : {}) } }
          : {}),
      };
      process.stdout.write("done\n");
    }
  } catch (error) {
    await Promise.all(createdFiles.map((fileUrl) => unlink(fileUrl).catch(() => {})));
    throw error;
  }

  await persist(assets);
  if (!onlyId) {
    await verifyCompleteManifest(
      { version: 2, inputHashVersion: CHAPTER_TWO_VOICE_INPUT_HASH_VERSION },
      assets,
    );
  }
  console.log(`Locked ${Object.keys(assets).length} chapter-two voice files; runtime playback never calls the synthesis API.`);
} finally {
  await lockHandle.close();
  await unlink(lockUrl).catch((error) => {
    if (error?.code !== "ENOENT") throw error;
  });
}
