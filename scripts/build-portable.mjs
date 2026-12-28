import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";
import { build } from "vite";
import { CHAPTER_TWO_ASSETS } from "../app/lib/chapter-two/assets.ts";
import { CHAPTER_TWO_BGM_ASSETS, CHAPTER_TWO_SFX_ASSETS } from "../app/lib/chapter-two/audio-assets.ts";
import { STORY_BGM_ASSETS, STORY_SFX_ASSETS } from "../app/lib/story-chapters/audio-assets.ts";
import { VOICE_ASSETS } from "../app/lib/voice-assets.ts";
import { CHAPTER_TWO_VOICE_ASSETS } from "../app/lib/chapter-two/voice-assets.ts";
import { STORY_VOICE_ASSETS } from "../app/lib/story-chapters/voice-assets.ts";

const root = fileURLToPath(new URL("../",import.meta.url));
const output = resolve(root,"outputs/zhongyan");
const files = Object.create(null);
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const source = name => readFile(resolve(root,name));

function add(name,bytes) {
  if (!/^[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)*$/i.test(name) || name.split("/").some(s=>s.startsWith("."))) {
    throw new Error("Not a relative package path: " + name);
  }
  if (files[name]) throw new Error("Duplicate package path: " + name);
  files[name]=bytes;
}

async function asset({src,path,sha256}) {
  const name = src ?? path;
  if (!/^\/(art|audio)\/[\w/-]+(?:\.[\w-]+)*\.(webp|svg|mp3|wav)$/.test(name)) throw new Error("Unexpected asset: "+name);
  const bytes = await source("public"+name);
  if (hash(bytes)!==sha256) throw new Error("Asset differs from manifest: "+name);
  add(name.slice(1),bytes);
}

// Use the same components, reducers and fixed recordings as the web app.
// Classic scripts avoid file: module CORS restrictions. Do not copy public/ wholesale.
const bundle=await build({
  root, configFile:false, envFile:false, base:"./",
  resolve:{alias:{
    "next/image":resolve(root,"portable/Image.tsx"),
    "next/link":resolve(root,"portable/Link.tsx"),
  }},
  build:{
    write:false, copyPublicDir:false, cssCodeSplit:false, assetsInlineLimit:0,
    rolldownOptions:{
      input:resolve(root,"portable/index.tsx"),
      output:{format:"iife",entryFileNames:"game.js",assetFileNames:"[name][extname]"},
    },
  },
});
for (const item of bundle.output) {
  if (item.type==="chunk" && item.isEntry) add("game.js",Buffer.from(item.code));
  else if (item.type==="asset" && item.fileName.endsWith(".css")) add("game.css",Buffer.from(item.source));
  else throw new Error("Unexpected portable bundle output: "+item.fileName);
}
if (!files["game.js"] || !files["game.css"]) throw new Error("Missing offline entry");
add("index.html",await source("portable/index.html"));
add("README.txt",await source("portable/README.txt"));
add("favicon.svg",await source("public/favicon.svg"));
const notices = [];
for (const pkg of ["react","react-dom","scheduler","tailwindcss"]) {
  notices.push(pkg+"\n"+await source("node_modules/"+pkg+"/LICENSE"));
}
add("LICENSES.txt",Buffer.from(notices.join("\n\n")));
const display=JSON.parse(await source("content/display-art.json"));
const scenes=JSON.parse(await source("content/requiem-art.json"));
for(const item of Object.values(display)) {
  await asset(item.full);
  if(item.thumb) await asset(item.thumb);
}
for(const item of scenes.files) await asset(item);
for(const item of Object.values(CHAPTER_TWO_ASSETS)) if(item.src.endsWith(".svg")) await asset(item);
for(const set of [VOICE_ASSETS,CHAPTER_TWO_VOICE_ASSETS,STORY_VOICE_ASSETS,
  CHAPTER_TWO_BGM_ASSETS,CHAPTER_TWO_SFX_ASSETS,STORY_BGM_ASSETS,STORY_SFX_ASSETS]){
  for(const item of Object.values(set)) await asset(item);
}
for(const [,ref] of files["game.css"].toString().matchAll(/url\(["']?([^'")]+)["']?\)/g)) {
  if(!ref.startsWith("data:") && !files[ref.replace(/^\.\//,"")]) throw new Error("Missing offline style asset: "+ref);
}

const archive=Object.create(null);
for(const [name,bytes] of Object.entries(files)){
  const target=resolve(output,name);
  await mkdir(dirname(target),{recursive:true});
  await writeFile(target,bytes);
  archive["zhongyan/"+name]=[bytes,{level:/\.(webp|mp3)$/.test(name)?0:6}];
}
const zip=zipSync(archive);
await writeFile(resolve(root,"outputs/zhongyan-offline.zip"),zip);
console.log("Ready: outputs/zhongyan/index.html | outputs/zhongyan-offline.zip");
console.log(Object.keys(files).length+" entries, "+zip.byteLength+" bytes, SHA-256 "+hash(zip));
