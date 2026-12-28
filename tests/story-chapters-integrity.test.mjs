import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { STORY_ANIMATIONS } from "../app/lib/story-chapters/animation.ts";
import { STORY_IMAGE_ASSETS } from "../app/lib/story-chapters/assets.ts";
import { STORY_CHAPTERS, STORY_PORTRAIT_NAMES, STORY_PORTRAITS, STORY_SPEAKER_NAMES } from "../app/lib/story-chapters/canon.ts";
import { STORY_CHAPTER_IDS } from "../app/lib/story-chapters/types.ts";

const css = await readFile(new URL("../app/chapter/story-chapter.module.css", import.meta.url), "utf8");

const expectedSourceRanges = {
  3: [3001, 4142, 22, 29],
  4: [4143, 4986, 30, 35],
  5: [4987, 6744, 36, 48],
  6: [6745, 8060, 49, 57],
  7: [8061, 9016, 58, 64],
  8: [9017, 9968, 65, 71],
  9: [9969, 11438, 72, 82],
  10: [11439, 12582, 83, 90],
  11: [12583, 14736, 91, 105],
};

const daoAccountIds = [
  "qixiaParty",
  "liZhang",
  "oldLu",
  "burned",
  "rewardBag",
  "interviewGroup",
];

function scene(chapterId, sceneId) {
  const result = STORY_CHAPTERS[chapterId].scenes.find((item) => item.id === sceneId);
  assert.ok(result, `missing scene ${sceneId}`);
  return result;
}

function field(chapterId, sceneId, fieldId) {
  const result = scene(chapterId, sceneId).puzzle?.fields.find((item) => item.id === fieldId);
  assert.ok(result, `missing field ${sceneId}/${fieldId}`);
  return result;
}

function observation(chapterId, sceneId, observationId) {
  const result = scene(chapterId, sceneId).observations.find((item) => item.id === observationId);
  assert.ok(result, `missing observation ${sceneId}/${observationId}`);
  return result;
}

test("chapter three through eleven use one contiguous frozen canon range", () => {
  for (const chapterId of STORY_CHAPTER_IDS) {
    const spec = STORY_CHAPTERS[chapterId];
    const [startLine, endLine, firstCanonChapter, lastCanonChapter] = expectedSourceRanges[chapterId];
    assert.equal(spec.source.startLine, startLine);
    assert.equal(spec.source.endLine, endLine);
    assert.equal(spec.source.chapters[0], firstCanonChapter);
    assert.equal(spec.source.chapters.at(-1), lastCanonChapter);
    if (chapterId > STORY_CHAPTER_IDS[0]) {
      assert.equal(STORY_CHAPTERS[chapterId - 1].source.endLine + 1, startLine);
    }
    if (spec.nextChapterId) assert.equal(spec.nextChapterId, chapterId + 1);
  }
});

test("scene, observation and dialogue ids stay globally unique", () => {
  const sceneIds = new Set();
  const observationIds = new Set();
  const dialogueIds = new Set();
  for (const chapter of Object.values(STORY_CHAPTERS)) {
    for (const scene of chapter.scenes) {
      assert.equal(sceneIds.has(scene.id), false, `duplicate scene id ${scene.id}`);
      sceneIds.add(scene.id);
      for (const observation of scene.observations) {
        assert.equal(observationIds.has(observation.id), false, `duplicate observation id ${observation.id}`);
        observationIds.add(observation.id);
      }
      for (const dialogue of scene.dialogue) {
        assert.equal(dialogueIds.has(dialogue.id), false, `duplicate dialogue id ${dialogue.id}`);
        dialogueIds.add(dialogue.id);
      }
    }
  }
});

test("every puzzle is fully authored and every fatal rule targets a valid option", () => {
  for (const chapter of Object.values(STORY_CHAPTERS)) {
    assert.ok(chapter.pressureLimit > 0);
    for (const scene of chapter.scenes) {
      if (!scene.puzzle) continue;
      const observationIds = new Set(scene.observations.map((observation) => observation.id));
      for (const requiredId of scene.puzzle.requiredObservationIds) {
        assert.ok(observationIds.has(requiredId), `${scene.id} requires missing observation ${requiredId}`);
      }
      for (const field of scene.puzzle.fields) {
        const optionValues = new Set(field.options.map((option) => option.value));
        assert.ok(optionValues.has(field.correctValue), `${scene.id}/${field.id} has no correct option`);
        for (const option of field.options) {
          if (option.value !== field.correctValue) {
            assert.ok(field.wrongMessages[option.value], `${scene.id}/${field.id}/${option.value} has no specific hint`);
          }
        }
      }
      for (const fatalRule of scene.puzzle.fatalRules ?? []) {
        const field = scene.puzzle.fields.find((item) => item.id === fatalRule.fieldId);
        assert.ok(field?.options.some((option) => option.value === fatalRule.value), `${scene.id} has invalid fatal choice`);
        assert.ok(chapter.scenes.some((item) => item.id === fatalRule.checkpointSceneId), `${scene.id} has invalid checkpoint`);
        for (const [fieldId, value] of Object.entries(fatalRule.when ?? {})) {
          const dependency = scene.puzzle.fields.find((item) => item.id === fieldId);
          assert.ok(dependency?.options.some((option) => option.value === value), `${scene.id} has invalid fatal dependency`);
        }
      }
      if (scene.puzzle.attemptLimit !== undefined) {
        assert.ok(Number.isInteger(scene.puzzle.attemptLimit) && scene.puzzle.attemptLimit > 0, `${scene.id} has invalid attemptLimit`);
        assert.ok(scene.puzzle.exhaustedFailure, `${scene.id} limits attempts without an exhausted failure`);
        const initialAttemptsUsed = scene.puzzle.initialAttemptsUsed ?? 0;
        assert.ok(Number.isInteger(initialAttemptsUsed) && initialAttemptsUsed >= 0, `${scene.id} has invalid initialAttemptsUsed`);
        assert.ok(initialAttemptsUsed < scene.puzzle.attemptLimit, `${scene.id} begins with no playable attempts`);
        assert.ok(
          chapter.scenes.some((item) => item.id === scene.puzzle.exhaustedFailure.checkpointSceneId),
          `${scene.id} has invalid exhausted checkpoint`,
        );
      } else {
        assert.equal(scene.puzzle.initialAttemptsUsed, undefined, `${scene.id} initializes attempts without a limit`);
        assert.equal(scene.puzzle.exhaustedFailure, undefined, `${scene.id} declares exhaustion without a limit`);
      }
    }
  }
});

test("chapters nine through eleven freeze the planned scene and animation ids", () => {
  const expected = {
    9: [
      ["c9-identity-cards", "c9-card-deal"],
      ["c9-spy-rules", "c9-corridor-rules"],
      ["c9-two-recruitments", "c9-two-offers"],
      ["c9-double-lock-relay", "c9-double-lock"],
      ["c9-caesar-rescue", "c9-code-unlock"],
      ["c9-blood-corridor", "c9-corridor-fight"],
      ["c9-spy-settlement", "c9-dog-settlement"],
      ["c9-echo-boundary", "c9-echo-lines"],
    ],
    10: [
      ["c10-massage-shelter", "c10-wound-cautery"],
      ["c10-li-confession", "c10-police-timeline"],
      ["c10-li-debt", "c10-debt-wire"],
      ["c10-li-mission", "c10-li-oath"],
      ["c10-left-without-dao", "c10-solo-departure"],
      ["c10-wrong-day", "c10-wrong-answer"],
      ["c10-two-year-taxi", "c10-night-taxi"],
      ["c10-no-edge", "c10-eyes-open"],
    ],
    11: [
      ["c11-reality-taxi", "c11-blue-sky-return"],
      ["c11-lottery-ledger", "c11-lottery-ledger"],
      ["c11-sky-crack", "c11-highway-lightwall"],
      ["c11-race-earthquake", "c11-stone-dodge"],
      ["c11-empty-home", "c11-ceiling-collapse"],
      ["c11-roundtable-again", "c11-table-repeats"],
      ["c11-secret-card", "c11-secret-card"],
      ["c11-liar-replay", "c11-liar-verdict"],
      ["c11-contract-and-cone", "c11-contract-cone"],
      ["c11-break-disaster", "c11-rope-reversal"],
      ["c11-two-medicines", "c11-medicine-balance"],
      ["c11-human-dragon", "c11-dragon-settlement"],
      ["c11-new-team", "c11-nine-person-team"],
      ["c11-heaven-mouth-invite", "c11-heaven-mouth"],
    ],
  };

  for (const chapterId of [9, 10, 11]) {
    assert.deepEqual(
      STORY_CHAPTERS[chapterId].scenes.map(({ id, animationId }) => [id, animationId]),
      expected[chapterId],
    );
  }
});

test("chapters nine through eleven keep every planned scene source boundary exact", () => {
  const expected = {
    "c9-identity-cards": [72, 72, 9969, 10123],
    "c9-spy-rules": [73, 74, 10125, 10355],
    "c9-two-recruitments": [75, 75, 10357, 10489],
    "c9-double-lock-relay": [76, 77, 10491, 10773],
    "c9-caesar-rescue": [78, 78, 10775, 10911],
    "c9-blood-corridor": [79, 80, 10913, 11213],
    "c9-spy-settlement": [81, 81, 11215, 11337],
    "c9-echo-boundary": [82, 82, 11339, 11438],
    "c10-massage-shelter": [83, 83, 11439, 11565],
    "c10-li-confession": [84, 84, 11567, 11713],
    "c10-li-debt": [85, 85, 11715, 11851],
    "c10-li-mission": [86, 86, 11853, 12009],
    "c10-left-without-dao": [87, 87, 12011, 12167],
    "c10-wrong-day": [88, 88, 12169, 12301],
    "c10-two-year-taxi": [89, 89, 12303, 12433],
    "c10-no-edge": [90, 90, 12435, 12582],
    "c11-reality-taxi": [91, 91, 12583, 12647],
    "c11-lottery-ledger": [91, 91, 12649, 12719],
    "c11-sky-crack": [92, 93, 12721, 12959],
    "c11-race-earthquake": [94, 94, 12961, 13115],
    "c11-empty-home": [95, 95, 13117, 13295],
    "c11-roundtable-again": [96, 96, 13297, 13445],
    "c11-secret-card": [97, 97, 13447, 13611],
    "c11-liar-replay": [98, 98, 13613, 13749],
    "c11-contract-and-cone": [99, 99, 13751, 13903],
    "c11-break-disaster": [100, 101, 13905, 14179],
    "c11-two-medicines": [102, 102, 14181, 14311],
    "c11-human-dragon": [103, 103, 14313, 14413],
    "c11-new-team": [103, 104, 14415, 14585],
    "c11-heaven-mouth-invite": [105, 105, 14587, 14736],
  };

  for (const chapterId of [9, 10, 11]) {
    for (const currentScene of STORY_CHAPTERS[chapterId].scenes) {
      const { chapterStart, chapterEnd, lineStart, lineEnd, kind } = currentScene.sourceRef;
      assert.deepEqual([chapterStart, chapterEnd, lineStart, lineEnd], expected[currentScene.id]);
      assert.equal(kind, "summary");
    }
  }
});

test("every visible speaker and portrait is registered", () => {
  for (const chapter of Object.values(STORY_CHAPTERS)) {
    for (const scene of chapter.scenes) {
      for (const portraitId of scene.portraitIds) {
        assert.ok(STORY_PORTRAITS[portraitId], `${scene.id} uses missing portrait ${portraitId}`);
        assert.ok(STORY_PORTRAIT_NAMES[portraitId], `${scene.id} exposes raw portrait id ${portraitId}`);
      }
      for (const line of scene.dialogue) {
        assert.ok(STORY_SPEAKER_NAMES[line.speakerId], `${line.id} uses missing speaker ${line.speakerId}`);
        const visible = scene.portraitIds.some((portraitId) => portraitId === line.speakerId || portraitId.startsWith(`${line.speakerId}-`));
        assert.ok(line.offscreen || visible, `${line.id} speaks without a matching portrait or offscreen flag`);
      }
    }
  }
});

test("chapter nine through eleven backgrounds and portraits are registered image assets", () => {
  const registeredPaths = new Set(Object.values(STORY_IMAGE_ASSETS).map(({ src }) => src));
  const missingPaths = new Set();
  for (const chapterId of [9, 10, 11]) {
    for (const currentScene of STORY_CHAPTERS[chapterId].scenes) {
      if (!registeredPaths.has(currentScene.backgroundAsset)) missingPaths.add(currentScene.backgroundAsset);
      for (const portraitId of currentScene.portraitIds) {
        const portraitPath = STORY_PORTRAITS[portraitId];
        if (!registeredPaths.has(portraitPath)) missingPaths.add(portraitPath);
      }
    }
  }
  assert.deepEqual([...missingPaths].sort(), [], "planned chapter 9-11 images are not yet registered");
});

test("every declared animation has a bespoke frame or dedicated CSS and a meaningful skip delay", async () => {
  const film = await readFile(new URL("../app/chapter/Reenactment.tsx", import.meta.url), "utf8");
  const filmed = new Set(Array.from(film.matchAll(/case "([^"]+)":/g), match => match[1]));
  const referenced = new Set(Object.values(STORY_CHAPTERS).flatMap((chapter) => chapter.scenes.flatMap((scene) => scene.animationId ?? [])));
  for (const animationId of referenced) {
    const animation = STORY_ANIMATIONS[animationId];
    assert.ok(animation, `missing animation ${animationId}`);
    assert.ok(animation.skippableAfterMs > 0 && animation.skippableAfterMs < animation.durationMs, `${animationId} has no protected opening`);
    if (!filmed.has(animationId)) assert.match(css, new RegExp(`data-animation=["']${animationId}["']`), `${animationId} falls back to generic CSS`);
  }
});

test("chapter six fixes both deaths and accounts for all ninety-six burned Dao", () => {
  const chapter = STORY_CHAPTERS[6];
  assert.deepEqual(chapter.initialDaoLedger, { qixiaParty: 96, liZhang: 1, oldLu: 0, burned: 0 });
  assert.equal(field(6, "c6-share-ledger", "total").correctValue, "96");
  assert.equal(field(6, "c6-share-ledger", "per-person").correctValue, "24");
  assert.equal(field(6, "c6-bell-trap", "dao-fate").correctValue, "all-burned");
  assert.deepEqual(scene(6, "c6-bell-trap").daoLedgerDeltaOnSolve, { qixiaParty: -96, burned: 96 });
  assert.match(scene(6, "c6-gokudo").canonicalEvent, /乔家劲先.*甜甜随后.*死亡/);
  assert.deepEqual(chapter.completionDaoLedger, { qixiaParty: 0, liZhang: 1, oldLu: 0, burned: 96 });

  const storeObservation = observation(6, "c6-return-store", "c6-li-left");
  assert.match(storeObservation.note, /起始筹码.*不代表.*最终余额/);
  assert.equal(field(6, "c6-human-pig-door", "fifty-two").correctValue, "unresolved");
  assert.deepEqual(observation(6, "c6-human-pig-door", "c6-number-52").sourceRef, {
    chapterStart: 57,
    chapterEnd: 57,
    lineStart: 7971,
    lineEnd: 7993,
    kind: "summary",
  });
});

test("chapter seven keeps 74/99 exact and Old Lu's confirmed ledger separate", () => {
  const chapter = STORY_CHAPTERS[7];
  assert.deepEqual(chapter.initialDaoLedger, { qixiaParty: 0, liZhang: 1, oldLu: 5, burned: 96 });
  assert.match(scene(7, "c7-pig-rules").lead, /至少.*五颗/);
  assert.match(observation(7, "c7-pig-rules", "c7-oldlu-ticket").note, /至少.*五颗.*存量未知/);
  assert.deepEqual(scene(7, "c7-pig-rules").daoLedgerDeltaOnSolve, { oldLu: -5 });
  assert.deepEqual(scene(7, "c7-read-reaction").daoLedgerDeltaOnSolve, { oldLu: 10 });
  assert.deepEqual(chapter.completionDaoLedger, { qixiaParty: 0, liZhang: 1, oldLu: 10, burned: 96 });

  assert.equal(field(7, "c7-optimal-split", "split").correctValue, "one-black-rest");
  assert.equal(field(7, "c7-optimal-split", "probability").correctValue, "74/99");
  assert.equal(scene(7, "c7-optimal-split").title, "九十九分之七十四");
  assert.match(STORY_ANIMATIONS["c7-stone-split"].caption, /九十九分之七十四/);
  assert.doesNotMatch(STORY_ANIMATIONS["c7-stone-split"].caption, /七十四分之九十九/);
  assert.match(scene(7, "c7-optimal-split").puzzle.solvedText, /1\/2×1 \+ 1\/2×49\/99 = 74\/99/);
  assert.equal(field(7, "c7-forced-wager", "truth-map").correctValue, "cold-lie-hot-truth");
  assert.doesNotMatch(scene(7, "c7-forced-wager").lead, /林檎.*假话|老吕.*真话/);
  assert.doesNotMatch(observation(7, "c7-forced-wager", "c7-glasses-truth").text, /林檎.*假话|老吕.*真话/);
  assert.match(observation(7, "c7-nested-question", "c7-opposite-answer").text, /林檎.*冰凉.*说假话.*老吕.*说真话/);

  const pair = field(7, "c7-force-one-of-each", "pair");
  assert.equal(pair.correctValue, "one-black-one-white");
  assert.match(pair.wrongMessages["two-white"], /反悔.*剩余棋子重选/);
  assert.match(pair.wrongMessages["two-black"], /直接.*胜局.*齐夏/);

  const fourAnswers = observation(7, "c7-atonement", "c7-four-answers").text;
  assert.match(fourAnswers, /不确定能否出去.*选择留下/);
  assert.match(fourAnswers, /三千六百颗最慢/);
  assert.match(fourAnswers, /赢“地”.*不要招惹“天”和“龙”/);
  assert.match(scene(7, "c7-atonement").canonicalEvent, /第五个问题.*枪响.*固定死亡/);
});

test("chapter eight preserves the unknown death, Rabbit aftermath and four-Dao transfer", async () => {
  const chapter = STORY_CHAPTERS[8];
  const emptyMaskScene = scene(8, "c8-empty-mask");
  assert.match(emptyMaskScene.lead, /没有留下额外的“道”.*摘下的猪头面具落在地上/);
  assert.doesNotMatch(emptyMaskScene.lead, /只留下一副空面具/);
  assert.deepEqual(emptyMaskScene.stagePropAssetIds, ["c8-human-pig-mask"]);
  assert.equal(observation(8, "c8-empty-mask", "c8-empty-pig-mask").visualAssetId, "c8-human-pig-mask");
  assert.ok(!emptyMaskScene.portraitIds.includes("human-pig"));
  assert.ok(!emptyMaskScene.portraitIds.includes("human-pig-unmasked"));
  assert.ok(!STORY_PORTRAITS["human-pig-mask"]);
  assert.match(STORY_ANIMATIONS["c8-mask-hidden"].caption, /废弃桌板后/);
  assert.doesNotMatch(STORY_ANIMATIONS["c8-mask-hidden"].caption, /背包/);
  assert.doesNotMatch(STORY_ANIMATIONS["c8-mask-hidden"].caption, /继承/);
  assert.match(field(8, "c8-empty-mask", "mask-action").wrongMessages.wear, /管理者制裁/);
  assert.doesNotMatch(field(8, "c8-empty-mask", "mask-action").wrongMessages.wear, /不可撤回/);
  const sharedCss = await readFile(new URL("../app/game/adventure.module.css", import.meta.url), "utf8");
  const stage = await readFile(new URL("../app/game/Adventure.tsx", import.meta.url), "utf8");
  assert.match(sharedCss, /\.prop img\s*\{[^}]*object-fit:contain/);
  assert.match(sharedCss, /\.exhibit\s*\{[^}]*object-fit:contain/);
  assert.match(stage, /data-stage-prop-id=\{item.id\}/);
  assert.match(stage, /data-asset-id=\{item.id\}/);
  assert.equal(field(8, "c8-heavens-mouth", "death-cause").correctValue, "unknown");
  assert.match(field(8, "c8-heavens-mouth", "death-cause").wrongMessages.xiaoxiao, /推测.*没有.*(?:物证|证据)/);
  assert.deepEqual(scene(8, "c8-heavens-mouth").sourceRef, {
    chapterStart: 65,
    chapterEnd: 66,
    lineStart: 9139,
    lineEnd: 9256,
    kind: "summary",
  });

  assert.equal(field(8, "c8-rabbit-reconstruction", "ox-ledger").correctValue, "4");
  assert.equal(field(8, "c8-rabbit-reconstruction", "prisoners").correctValue, "zhang-tank-li-cuff");
  assert.equal(field(8, "c8-rabbit-reconstruction", "objects").correctValue, "key-tank-valve-two-steps");
  assert.deepEqual(scene(8, "c8-rabbit-reconstruction").daoLedgerDeltaOnSolve, { liZhang: 3 });
  assert.equal(field(8, "c8-sacrifice-sequence", "first-phase").correctValue, "keep-fail-sacrifice");
  assert.equal(field(8, "c8-sacrifice-sequence", "rescue-phase").correctValue, "valve-glass-wire");
  assert.deepEqual(observation(8, "c8-bell-anomaly", "c8-object-pairs").sourceRef, {
    chapterStart: 67,
    chapterEnd: 68,
    lineStart: 9387,
    lineEnd: 9541,
    kind: "summary",
  });

  assert.deepEqual(scene(8, "c8-three-questions").daoLedgerDeltaOnSolve, { qixiaParty: 4, liZhang: -4 });
  assert.deepEqual(chapter.completionDaoLedger, { qixiaParty: 4, liZhang: 0, oldLu: 10, burned: 96 });
  assert.match(chapter.completionText, /章晨泽把四颗.*全部交给齐夏.*老吕个人的十颗仍单独记账/);
});

function fullLedger(ledger) {
  return Object.fromEntries(daoAccountIds.map((accountId) => [accountId, ledger[accountId] ?? 0]));
}

function canonicalLedger(chapter) {
  const ledger = fullLedger(chapter.initialDaoLedger);
  for (const currentScene of chapter.scenes) {
    for (const delta of [currentScene.daoLedgerDeltaOnSolve, currentScene.daoLedgerDeltaOnAdvance]) {
      for (const [accountId, amount] of Object.entries(delta ?? {})) {
        ledger[accountId] += amount;
      }
    }
  }
  return ledger;
}

test("chapters nine through eleven preserve all six Dao accounts and exact deltas", () => {
  for (const chapterId of [9, 10, 11]) {
    const chapter = STORY_CHAPTERS[chapterId];
    for (const accountId of daoAccountIds) {
      assert.ok(Object.hasOwn(chapter.initialDaoLedger, accountId), `chapter ${chapterId} initial ledger omits ${accountId}`);
      assert.ok(Object.hasOwn(chapter.completionDaoLedger, accountId), `chapter ${chapterId} completion ledger omits ${accountId}`);
      assert.ok(chapter.daoAccountLabels?.[accountId], `chapter ${chapterId} has no label for ${accountId}`);
    }
    assert.deepEqual(canonicalLedger(chapter), fullLedger(chapter.completionDaoLedger));
  }

  assert.deepEqual(scene(9, "c9-identity-cards").daoLedgerDeltaOnSolve, { oldLu: -4 });
  assert.deepEqual(scene(9, "c9-two-recruitments").daoLedgerDeltaOnSolve, { oldLu: 5 });
  assert.deepEqual(scene(9, "c9-spy-settlement").daoLedgerDeltaOnSolve, { rewardBag: 20 });
  assert.deepEqual(STORY_CHAPTERS[9].completionDaoLedger, {
    qixiaParty: 4,
    liZhang: 0,
    oldLu: 11,
    burned: 96,
    rewardBag: 20,
    interviewGroup: 0,
  });

  assert.equal(STORY_CHAPTERS[10].scenes.some((item) => item.daoLedgerDeltaOnSolve || item.daoLedgerDeltaOnAdvance), false);
  assert.deepEqual(scene(11, "c11-human-dragon").daoLedgerDeltaOnSolve, { interviewGroup: 4 });
  assert.deepEqual(STORY_CHAPTERS[11].completionDaoLedger, {
    qixiaParty: 0,
    liZhang: 0,
    oldLu: 0,
    burned: 0,
    rewardBag: 0,
    interviewGroup: 4,
  });
});

test("chapter nine preserves relay causality, local failure and echo evidence boundaries", () => {
  assert.equal(field(9, "c9-identity-cards", "sender").correctValue, "lin");
  assert.equal(field(9, "c9-identity-cards", "receiver").correctValue, "qixia");
  assert.equal(field(9, "c9-identity-cards", "hostage-spy").correctValue, "zhang-oldlu");
  assert.equal(field(9, "c9-double-lock-relay", "receiver-action").correctValue, "add-silver-return");
  assert.equal(field(9, "c9-double-lock-relay", "sender-action").correctValue, "remove-gold-return");
  assert.equal(field(9, "c9-double-lock-relay", "final-action").correctValue, "open-silver");

  const cipherPuzzle = scene(9, "c9-caesar-rescue").puzzle;
  assert.equal(cipherPuzzle.attemptLimit, 3);
  assert.equal(cipherPuzzle.initialAttemptsUsed, 0);
  assert.equal(cipherPuzzle.exhaustedFailure.checkpointSceneId, "c9-caesar-rescue");
  assert.equal(field(9, "c9-caesar-rescue", "shift").correctValue, "minus-three");
  assert.equal(field(9, "c9-caesar-rescue", "pinyin").correctValue, "JIDAOWANSUI");
  assert.equal(field(9, "c9-caesar-rescue", "password").correctValue, "极道万岁");

  assert.match(observation(9, "c9-blood-corridor", "c9-corridor-causality").text, /踩到.*铁盒.*喉咙撞上/);
  assert.doesNotMatch(observation(9, "c9-blood-corridor", "c9-corridor-causality").text, /精准.*刺/);
  assert.match(scene(9, "c9-blood-corridor").canonicalEvent, /吕凤先/);
  assert.match(observation(9, "c9-echo-boundary", "c9-echo-stated").text, /两种.*听到回响.*回响消失/);
  assert.match(observation(9, "c9-echo-boundary", "c9-echo-inferred").note, /没有得到管理者确认/);
});

test("chapter ten keeps the fixed death, unknown day and driver identity unresolved", () => {
  assert.equal(field(10, "c10-wrong-day", "correct-day").correctValue, "unresolved");
  assert.equal(field(10, "c10-wrong-day", "ymwdh-tail").correctValue, "MS");
  assert.equal(field(10, "c10-two-year-taxi", "driver-status").correctValue, "unresolved");
  assert.deepEqual(STORY_CHAPTERS[10].initialDaoLedger, STORY_CHAPTERS[10].completionDaoLedger);

  const fixedDeath = scene(10, "c10-no-edge");
  assert.match(fixedDeath.canonicalEvent, /固定死亡.*不进入重试页/);
  assert.equal(fixedDeath.puzzle.exhaustedFailure, undefined);
  assert.equal(fixedDeath.puzzle.fatalRules, undefined);
});

test("wound-state portraits persist through chapters nine and ten, then reset in chapter eleven", () => {
  assert.ok(scene(9, "c9-blood-corridor").portraitIds.includes("qixia-wounded"));
  assert.ok(scene(9, "c9-blood-corridor").portraitIds.includes("old-lu-injured"));
  assert.ok(scene(9, "c9-blood-corridor").portraitIds.includes("zhang-trauma"));
  for (const sceneId of ["c9-spy-settlement", "c9-echo-boundary"]) {
    assert.ok(scene(9, sceneId).portraitIds.includes("qixia-wounded"));
    assert.ok(scene(9, sceneId).portraitIds.includes("zhang-trauma"));
  }

  for (const currentScene of STORY_CHAPTERS[10].scenes) {
    if (!currentScene.portraitIds.some((portraitId) => portraitId.startsWith("qixia"))) continue;
    assert.ok(currentScene.portraitIds.includes("qixia-wounded"), `${currentScene.id} loses Qixia's shoulder wound`);
    assert.equal(currentScene.portraitIds.includes("qixia"), false, `${currentScene.id} shows healthy Qixia before reset`);
  }

  for (const currentScene of STORY_CHAPTERS[11].scenes) {
    assert.equal(currentScene.portraitIds.includes("qixia-wounded"), false, `${currentScene.id} carries the old wound across reset`);
  }
  assert.ok(scene(11, "c11-reality-taxi").portraitIds.includes("qixia"));
});

test("chapter eleven resets the cycle and preserves every delayed conclusion", () => {
  const chapter = STORY_CHAPTERS[11];
  assert.equal(chapter.cycleReset, true);
  assert.equal(chapter.nextChapterId, undefined);
  assert.match(chapter.continuationStatus, /第 12 章制作中.*原著第 106 章继续/);

  assert.equal(field(11, "c11-reality-taxi", "reality-conclusion").correctValue, "pre-earthquake-appearance");
  assert.equal(field(11, "c11-lottery-ledger", "cash").correctValue, "200");
  assert.equal(field(11, "c11-lottery-ledger", "prize").correctValue, "190");
  assert.equal(field(11, "c11-lottery-ledger", "tax").correctValue, "38");
  assert.equal(field(11, "c11-lottery-ledger", "net-check").correctValue, "152-48");
  assert.equal(field(11, "c11-human-dragon", "handoff").correctValue, "unknown");

  const medicinePuzzle = scene(11, "c11-two-medicines").puzzle;
  assert.equal(medicinePuzzle.attemptLimit, 3);
  assert.equal(medicinePuzzle.initialAttemptsUsed, 1);
  assert.equal(medicinePuzzle.exhaustedFailure.checkpointSceneId, "c11-two-medicines");
  assert.equal(field(11, "c11-two-medicines", "transform").correctValue, "grind-all-mix");
  assert.equal(field(11, "c11-two-medicines", "daily-dose").correctValue, "ten-equal-portions");

  assert.match(scene(11, "c11-empty-home").canonicalEvent, /固定坍塌.*直接进入第二轮圆桌/);
  assert.equal(field(11, "c11-heaven-mouth-invite", "body-day").correctValue, "eleven");
  assert.equal(field(11, "c11-heaven-mouth-invite", "mind-day").correctValue, "four");
});
