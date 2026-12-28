import { createHash } from "node:crypto";
import { readdir, readFile, realpath, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const apply = process.argv.includes("--apply");
const manifestUrl = new URL("../content/story-chapters-voice-manifest.json", import.meta.url);
const voiceDirectoryUrl = new URL("../public/audio/story-chapters/voice/", import.meta.url);
const voiceDirectory = path.resolve(fileURLToPath(voiceDirectoryUrl));
const verifiedDirectory = await realpath(voiceDirectory);
const manifest = JSON.parse(await readFile(manifestUrl, "utf8"));

if (manifest.version !== 2 || manifest.lockPolicy !== "pre-render-once-never-generate-on-click") {
  throw new Error("Refusing cleanup: content/story-chapters-voice-manifest.json is not the current locked manifest.");
}

const referencedFiles = new Set();
for (const [lineId, asset] of Object.entries(manifest.assets ?? {})) {
  if (!asset?.src?.startsWith("/audio/story-chapters/voice/") || !asset.src.endsWith(".mp3")) {
    throw new Error(`${lineId} has an unsafe story voice path.`);
  }
  const fileName = path.basename(asset.src);
  if (referencedFiles.has(fileName)) throw new Error(`Two manifest entries reference ${fileName}.`);
  referencedFiles.add(fileName);
}

const diskFiles = (await readdir(verifiedDirectory, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name.endsWith(".mp3"))
  .map((entry) => entry.name)
  .sort();
const orphans = diskFiles.filter((fileName) => !referencedFiles.has(fileName));

for (const fileName of orphans) {
  const candidate = path.resolve(verifiedDirectory, fileName);
  if (!candidate.startsWith(`${verifiedDirectory}${path.sep}`)) {
    throw new Error(`Refusing path outside story voice directory: ${candidate}`);
  }
  const data = await readFile(candidate);
  const digest = createHash("sha256").update(data).digest("hex");
  console.log(`${apply ? "Removing" : "Orphan"} ${fileName} (${data.length} bytes, sha256=${digest}).`);
  if (apply) await unlink(candidate);
}

console.log(`${apply ? "Removed" : "Found"} ${orphans.length} orphan story voice MP3 files; ${referencedFiles.size} files remain manifest-locked.`);
