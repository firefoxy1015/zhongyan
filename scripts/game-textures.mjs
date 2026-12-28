import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import { dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { texture } from "../app/game/art.ts";
import { STORY_PORTRAITS } from "../app/lib/story-chapters/canon.ts";

const root = fileURLToPath(new URL("../public", import.meta.url));
const manifest = new URL("../content/display-art.json", import.meta.url);
const check = process.argv.includes("--check");
const portraits = new Set(Object.values(STORY_PORTRAITS));
const sources = (await readdir(join(root, "art"), { recursive: true }))
  .map(file => "/art/" + file.split(sep).join("/"))
  .filter(file => /^\/art\/(chapter-\d+\/)?[^/]+\.png$/.test(file) && file !== "/art/tiantian-v1.png")
  .sort();
const digest = data => createHash("sha256").update(data).digest("hex");
const entries = {};
let raw = 0, full = 0, small = 0;

for (const path of sources) {
  const bytes = await readFile(join(root, path));
  const { width, height, hasAlpha } = await sharp(bytes).metadata();
  raw += bytes.length;
  const entry = entries[path] = { sha256: digest(bytes), width, height };
  for (const thumb of portraits.has(path) ? [false, true] : [false]) {
    const target = texture(path, thumb);
    assert.ok(target.startsWith("/art/display/") && target.endsWith(".webp"));
    const file = join(root, target);
    if (!check) {
      await mkdir(dirname(file), { recursive: true });
      const encoder = sharp(bytes);
      if (thumb) encoder.resize({ height: 640, withoutEnlargement: true });
      await encoder.webp({ quality: thumb ? 88 : 93, effort: 5, smartSubsample: true }).toFile(file);
    }
    const display = await readFile(file);
    const meta = await sharp(display).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.height, thumb ? Math.min(640, height) : height);
    assert.ok(Math.abs(meta.width - width * meta.height / height) <= 1, target);
    if (hasAlpha && !(await sharp(bytes).stats()).isOpaque) assert.ok(meta.hasAlpha, target);
    entry[thumb ? "thumb" : "full"] = { path: target, bytes: display.length, sha256: digest(display) };
    if (thumb) small += display.length;
    else full += display.length;
  }
}
for (const p of portraits) assert.ok(entries[p]?.thumb, p);
if (check) {
  assert.deepEqual(JSON.parse(await readFile(manifest, "utf8")), entries, "Run npm run art:pack after updating the masters");
} else {
  await writeFile(manifest, JSON.stringify(entries, null, 2) + "\n");
}
console.log({ checked: check, images: sources.length, portraits: portraits.size, raw, full, small });
