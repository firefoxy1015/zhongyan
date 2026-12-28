import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CHAPTER_ONE_DRAFT_SPECS,
  CHAPTER_ONE_ROOM_CLUE_IDS,
  CHAPTER_ONE_STORY_IDS,
} from "../app/lib/chapter-one/canon.ts";

const componentUrl = new URL("../app/chapter/1/ChapterOneGame.tsx", import.meta.url);
const deskUrl = new URL("../app/chapter/1/DraftDesk.tsx", import.meta.url);
const cssUrl = new URL("../app/chapter/1/chapter-one.module.css", import.meta.url);

test("chapter one exposes a stable tabletop automation contract", async () => {
  const source = (await readFile(componentUrl, "utf8")) + (await readFile(deskUrl, "utf8"));

  for (const attribute of [
    "data-chapter-one-screen",
    "data-ch1-table-scene",
    "data-clock-minutes",
    "data-room-clue-id",
    "data-seat-id",
    "data-evidence-id",
    "data-evidence-location",
    "data-draft-id",
    "data-draft-slot-id",
    "data-ballot-target-id",
    "data-ch1-vote-panel",
    "data-ch1-outcome",
  ]) {
    assert.match(source, new RegExp(attribute), `missing ${attribute} from the first-chapter UI contract`);
  }

  assert.equal(CHAPTER_ONE_STORY_IDS.length, 9);
  assert.equal(CHAPTER_ONE_ROOM_CLUE_IDS.filter((clueId) => clueId !== "identity").length, 6);
  assert.equal(Object.keys(CHAPTER_ONE_DRAFT_SPECS).length, 4);
  assert.match(source, /page === "rule-reversal"[\s\S]*?合上草稿，拿起白纸/);
});

test("chapter one supports pointer drag and accessible click-to-place without form selects", async () => {
  const source = await readFile(deskUrl, "utf8");
  assert.match(source, /onPointerDown=\{event => onPointerDown\(event,o\.id\)\}/);
  assert.match(source, /setPointerCapture\(event\.pointerId\)/);
  assert.match(source, /onPointerMove=\{onPointerMove\}/);
  assert.match(source, /onPointerUp=\{onPointerUp\} onPointerCancel=\{cancel\}/);
  assert.match(source, /document\.elementFromPoint\(event\.clientX, event\.clientY\)/);
  assert.match(source, /<button [^>]*data-draft-slot-id/);
  assert.match(source, /event\.detail === 0\) put\(o\.id, active\.id\)/);
  assert.doesNotMatch(source, /<select\b/i);
});

test("chapter one keeps touch targets and responsive tabletop layers explicit", async () => {
  const css = await readFile(cssUrl, "utf8");
  const buttonRule = css.match(/\.game button\s*\{([^}]*)\}/)?.[1] ?? "";

  assert.match(buttonRule, /min-width:\s*44px;/);
  assert.match(buttonRule, /min-height:\s*44px;/);
  assert.match(css, /\.game\s*\{[\s\S]*?overflow-x:\s*clip;/);
  assert.match(css, /@media \(max-width:\s*560px\)/);
  assert.match(css, /@media \(max-height:\s*500px\) and \(orientation:\s*landscape\)/);
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);
});
