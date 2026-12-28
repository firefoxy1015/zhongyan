import {
  CROSS_EXAMINATIONS,
  DEDUCTION_PUZZLES,
  ROOM_CLUES,
  type DeductionPuzzleId,
  type RoomClueId,
} from "../deduction-game.ts";
import {
  CANONICAL_LIAR_TARGET,
  LIAR_GAME,
} from "../liar-game.ts";
import type {
  ChapterOneCharacterId,
  ChapterOneDraftItemId,
  ChapterOneDraftOption,
  ChapterOneDraftSpec,
  ChapterOneEvidenceId,
} from "./types.ts";

export {
  CANONICAL_LIAR_TARGET,
  CROSS_EXAMINATIONS,
  DEDUCTION_PUZZLES,
  LIAR_GAME,
  ROOM_CLUES,
};

export const CHAPTER_ONE_MAX_MINUTES = 60 as const;

export const CHAPTER_ONE_STORY_IDS = [
  "tiantian",
  "qiao",
  "xiao",
  "zhao",
  "han",
  "zhang",
  "li",
  "lin",
  "qixia",
] as const satisfies readonly ChapterOneCharacterId[];

export const CHAPTER_ONE_ROOM_CLUE_IDS = [
  "identity",
  "host-account",
  "wall-grid",
  "clock",
  "occupants",
  "air-rate",
  "headless-body",
] as const satisfies readonly RoomClueId[];

export const CHAPTER_ONE_SUSPECT_IDS = [
  CANONICAL_LIAR_TARGET,
  ...CHAPTER_ONE_STORY_IDS,
] as const;

export const CHAPTER_ONE_EVIDENCE_IDS = [
  "rule-exclusive-liar",
  "host-story",
  "tiantian-terminal",
  "qiao-money",
  "qiao-terminal",
  "xiao-terminal",
  "zhao-terminal",
  "han-terminal",
  "zhang-money",
  "zhang-trial",
  "zhang-terminal",
  "li-money",
  "li-stakeout",
  "li-terminal",
  "lin-terminal",
  "qixia-money",
  "qixia-terminal",
  "room:identity",
  "room:wall-grid",
  "room:clock",
  "room:occupants",
  "room:air-rate",
  "room:headless-body",
] as const satisfies readonly ChapterOneEvidenceId[];

export interface ChapterOneEvidenceCard {
  id: ChapterOneEvidenceId;
  label: string;
  text: string;
  kind: "规则" | "证词" | "观察" | "案件";
  storyId?: ChapterOneCharacterId | "renyang";
}

// These cards contain only what Qi Xia can directly hear or observe. Conclusions
// stay on the reverse side of a draft until the player validates that draft.
export const CHAPTER_ONE_EVIDENCE_CARDS: readonly ChapterOneEvidenceCard[] = [
  { id: "rule-exclusive-liar", label: "人羊公布的规则", text: "所有讲故事的人中，有且只有一位说谎者。", kind: "规则", storyId: "renyang" },
  { id: "host-story", label: "人羊的开场叙述", text: "人羊说，把众人聚在这里是为了创造一个“神”。", kind: "规则", storyId: "renyang" },
  { id: "tiantian-terminal", label: "广告牌砸向车辆", text: "甜甜看见广告牌朝车辆砸下，之后只记得自己失去意识。", kind: "证词", storyId: "tiantian" },
  { id: "qiao-money", label: "债主被骗二百万", text: "乔家劲说，债主声称自己被人骗走二百万元。", kind: "案件", storyId: "qiao" },
  { id: "qiao-terminal", label: "天台坠落", text: "乔家劲从高楼天台坠向广告牌，之后只说自己记不清了。", kind: "证词", storyId: "qiao" },
  { id: "xiao-terminal", label: "失控车辆", text: "失控车辆朝肖冉与孩子冲来，她没有说明之后发生了什么。", kind: "证词", storyId: "xiao" },
  { id: "zhao-terminal", label: "手术室坍塌", text: "赵海博被医疗推车撞倒，还没站起来，天花板就开裂了。", kind: "证词", storyId: "zhao" },
  { id: "han-terminal", label: "抵达过程空白", text: "韩一墨说自己不记得地震，也不知道如何来到这里。", kind: "证词", storyId: "han" },
  { id: "zhang-money", label: "当事人被骗二百万", text: "章晨泽说，当事人被骗走二百万元。", kind: "案件", storyId: "zhang" },
  { id: "zhang-trial", label: "准备开庭资料", text: "章晨泽正在整理这起案件的开庭资料。", kind: "案件", storyId: "zhang" },
  { id: "zhang-terminal", label: "车辆坠入地裂", text: "章晨泽的车被连续追尾，坠入地面裂缝，随后失去意识。", kind: "证词", storyId: "zhang" },
  { id: "li-money", label: "诈骗案涉案二百万", text: "李尚武说，正在蹲守的诈骗犯涉案金额为二百万元。", kind: "案件", storyId: "li" },
  { id: "li-stakeout", label: "嫌疑人仍在蹲守范围", text: "李尚武当时仍在车内蹲守那名诈骗嫌疑人。", kind: "案件", storyId: "li" },
  { id: "li-terminal", label: "勒痕与重击", text: "李尚武被人从后座勒住，脑后遭到重击，再醒来就在这里。", kind: "证词", storyId: "li" },
  { id: "lin-terminal", label: "高层工作室坍塌", text: "林檎所在的高层工作室发生坍塌，她只说自己失去意识。", kind: "证词", storyId: "lin" },
  { id: "qixia-money", label: "洗钱二百万", text: "齐夏说，自己正在处理二百万元，最后到手一百四十万。", kind: "案件", storyId: "qixia" },
  { id: "qixia-terminal", label: "倒塌门廊", text: "齐夏被倒塌的门廊压住，把故事停在失去意识。", kind: "证词", storyId: "qixia" },
  { id: "room:identity", label: "扣住的身份牌", text: "齐夏抽到的牌面写着“说谎者”。", kind: "观察" },
  { id: "room:wall-grid", label: "等距墙面刻线", text: "墙面和地面的刻线间隔相同，每格边长约一米。", kind: "观察" },
  { id: "room:clock", label: "座钟", text: "游戏从十二点开始，座钟正向一点逼近；人羊称众人此前沉睡十二小时。", kind: "观察" },
  { id: "room:occupants", label: "房间人数", text: "桌边有九名参与者；桌外还站着一直在呼吸和说话的人羊。", kind: "观察" },
  { id: "room:air-rate", label: "每分钟耗气量", text: "正常人每分钟大约消耗 0.007 立方米空气。", kind: "观察" },
  { id: "room:headless-body", label: "无头尸体", text: "人羊曾单手击碎人的头骨。", kind: "观察" },
] as const;

export const INITIAL_CHAPTER_ONE_EVIDENCE_IDS = [
  "rule-exclusive-liar",
  "host-story",
] as const satisfies readonly ChapterOneEvidenceId[];

const OBSERVATION_EVIDENCE = {
  identity: ["room:identity"],
  "host-account": ["host-story"],
  "wall-grid": ["room:wall-grid"],
  clock: ["room:clock"],
  occupants: ["room:occupants"],
  "air-rate": ["room:air-rate"],
  "headless-body": ["room:headless-body"],
} as const satisfies Readonly<Record<RoomClueId, readonly ChapterOneEvidenceId[]>>;

const TESTIMONY_EVIDENCE = {
  tiantian: [],
  qiao: ["qiao-money"],
  xiao: [],
  zhao: [],
  han: [],
  zhang: ["zhang-money", "zhang-trial"],
  li: ["li-money", "li-stakeout"],
  lin: [],
  qixia: ["qixia-money"],
} as const satisfies Readonly<Record<ChapterOneCharacterId, readonly ChapterOneEvidenceId[]>>;

const CHALLENGE_EVIDENCE = {
  tiantian: ["tiantian-terminal"],
  qiao: ["qiao-terminal"],
  xiao: ["xiao-terminal"],
  zhao: ["zhao-terminal"],
  han: ["han-terminal"],
  zhang: ["zhang-terminal"],
  li: ["li-terminal"],
  lin: ["lin-terminal"],
  qixia: ["qixia-terminal"],
} as const satisfies Readonly<Record<ChapterOneCharacterId, readonly ChapterOneEvidenceId[]>>;

export function evidenceUnlockedByObservation(clueId: RoomClueId): readonly ChapterOneEvidenceId[] {
  return OBSERVATION_EVIDENCE[clueId] ?? [];
}

export function evidenceUnlockedByTestimony(storyId: ChapterOneCharacterId): readonly ChapterOneEvidenceId[] {
  return TESTIMONY_EVIDENCE[storyId] ?? [];
}

export function evidenceUnlockedByChallenge(storyId: ChapterOneCharacterId): readonly ChapterOneEvidenceId[] {
  return CHALLENGE_EVIDENCE[storyId] ?? [];
}

const tile = (id: `tile:${string}`, label: string): ChapterOneDraftOption => ({ id, label });

const CASE_VERDICT_OPTIONS = [
  tile("tile:case:proves-one-liar", "证明其中一人说谎"),
  tile("tile:case:not-certain", "只能旁证，不能百分百定罪"),
  tile("tile:case:unrelated", "四件完全无关的事"),
] as const;

const AIR_NUMBER_OPTIONS = {
  length: [tile("tile:air:length-3", "3"), tile("tile:air:length-4", "4"), tile("tile:air:length-9", "9")],
  width: [tile("tile:air:width-3", "3"), tile("tile:air:width-4", "4"), tile("tile:air:width-10", "10")],
  height: [tile("tile:air:height-1", "1"), tile("tile:air:height-3", "3"), tile("tile:air:height-4", "4")],
  people: [tile("tile:air:people-8", "8"), tile("tile:air:people-9", "9"), tile("tile:air:people-10", "10")],
  hours: [tile("tile:air:hours-1", "1"), tile("tile:air:hours-12", "12"), tile("tile:air:hours-13", "13")],
  rate: [tile("tile:air:rate-0007", "0.007"), tile("tile:air:rate-042", "0.42"), tile("tile:air:rate-42", "4.2")],
  withoutHost: [tile("tile:air:without-host-8", "8"), tile("tile:air:without-host-9", "9"), tile("tile:air:without-host-10", "10")],
  verdict: [
    tile("tile:air:enough", "空气足够所有人使用"),
    tile("tile:air:impossible", "耗气量已经超过房间体积"),
    tile("tile:air:host-only", "只有人羊会缺氧"),
  ],
} as const;

const LAST_MOMENT_OPTIONS = {
  subject: [tile("tile:last:four", "四个人"), tile("tile:last:eight", "八个人"), tile("tile:last:nine", "九名参与者")],
  truth: [tile("tile:last:unconscious", "只是昏迷"), tile("tile:last:dead", "都已经死亡"), tile("tile:last:no-earthquake", "从未遭遇地震")],
  wording: [tile("tile:last:lost-consciousness", "失去意识"), tile("tile:last:arrived", "来到这里"), tile("tile:last:strangers", "互不相识")],
  verdict: [tile("tile:last:all-lied", "九人都说了谎"), tile("tile:last:qixia-only", "只有齐夏说谎"), tile("tile:last:unrelated", "故事彼此无关")],
} as const;

const RULE_OPTIONS = {
  scope: [tile("tile:rule:qixia", "只有齐夏"), tile("tile:rule:storytellers", "讲故事的人"), tile("tile:rule:participants", "九名参与者")],
  certain: [tile("tile:rule:qiao", "乔家劲"), tile("tile:rule:qixia", "齐夏"), tile("tile:rule:human-sheep", "人羊")],
} as const;

export const CHAPTER_ONE_DRAFT_SPECS: Readonly<Record<DeductionPuzzleId, ChapterOneDraftSpec>> = {
  "case-thread": {
    id: "case-thread",
    tab: "草稿甲",
    title: "二百万元案件链",
    instruction: "把四张金额证物放到对应讲述者旁，再判断这条案件链能证明到哪一步。",
    slots: [
      { id: "qiao-money", label: "乔家劲", kind: "evidence", answerItemId: "qiao-money" },
      { id: "zhang-money", label: "章晨泽", kind: "evidence", answerItemId: "zhang-money" },
      { id: "li-money", label: "李尚武", kind: "evidence", answerItemId: "li-money" },
      { id: "qixia-money", label: "齐夏", kind: "evidence", answerItemId: "qixia-money" },
      { id: "case-trial", label: "案件进度：准备开庭", kind: "evidence", answerItemId: "zhang-trial" },
      { id: "case-stakeout", label: "案件进度：仍在蹲守", kind: "evidence", answerItemId: "li-stakeout" },
      { id: "case-verdict", label: "案件链结论", kind: "tile", answerItemId: "tile:case:not-certain", options: CASE_VERDICT_OPTIONS },
    ],
    requiredEvidenceIds: ["qiao-money", "zhang-money", "li-money", "qixia-money", "zhang-trial", "li-stakeout"],
    requiredSolvedPuzzleIds: [],
    success: "二百万元把四段故事连在一起，但城市与时间仍不足以百分之百定罪。",
  },
  "air-ledger": {
    id: "air-ledger",
    tab: "草稿乙",
    title: "密闭房间里的空气账",
    instruction: "先放入四张房间观察，再用数字磁贴补完三行空气账。",
    slots: [
      { id: "wall-source", label: "房间尺寸来源", kind: "evidence", answerItemId: "room:wall-grid" },
      { id: "clock-source", label: "密闭时间来源", kind: "evidence", answerItemId: "room:clock" },
      { id: "occupants-source", label: "人数来源", kind: "evidence", answerItemId: "room:occupants" },
      { id: "rate-source", label: "耗气率来源", kind: "evidence", answerItemId: "room:air-rate" },
      { id: "length", label: "长度", kind: "tile", answerItemId: "tile:air:length-4", options: AIR_NUMBER_OPTIONS.length },
      { id: "width", label: "宽度", kind: "tile", answerItemId: "tile:air:width-4", options: AIR_NUMBER_OPTIONS.width },
      { id: "height", label: "高度", kind: "tile", answerItemId: "tile:air:height-3", options: AIR_NUMBER_OPTIONS.height },
      { id: "people", label: "房间内人数", kind: "tile", answerItemId: "tile:air:people-10", options: AIR_NUMBER_OPTIONS.people },
      { id: "hours", label: "密闭小时", kind: "tile", answerItemId: "tile:air:hours-13", options: AIR_NUMBER_OPTIONS.hours },
      { id: "rate", label: "每人每小时耗气", kind: "tile", answerItemId: "tile:air:rate-042", options: AIR_NUMBER_OPTIONS.rate },
      { id: "without-host", label: "排除人羊后人数", kind: "tile", answerItemId: "tile:air:without-host-9", options: AIR_NUMBER_OPTIONS.withoutHost },
      { id: "air-verdict", label: "空气账结论", kind: "tile", answerItemId: "tile:air:impossible", options: AIR_NUMBER_OPTIONS.verdict },
    ],
    requiredEvidenceIds: ["room:wall-grid", "room:clock", "room:occupants", "room:air-rate"],
    requiredSolvedPuzzleIds: [],
    success: "48 立方米小于十人十三小时的应耗空气；即使排除人羊，九人的耗气量仍超过房间体积。",
  },
  "last-moment": {
    id: "last-moment",
    tab: "草稿丙",
    title: "九人共同避开的最后一刻",
    instruction: "把九张末刻证物放回各自姓名，再选择它们共同遮蔽的事实。",
    slots: [
      ...CHAPTER_ONE_STORY_IDS.map((storyId) => ({
        id: `terminal:${storyId}`,
        label: LIAR_GAME.stories.find((story) => story.id === storyId)?.name ?? storyId,
        kind: "evidence" as const,
        answerItemId: `${storyId}-terminal` as ChapterOneEvidenceId,
      })),
      { id: "subject", label: "共同说谎者", kind: "tile", answerItemId: "tile:last:nine", options: LAST_MOMENT_OPTIONS.subject },
      { id: "truth", label: "真实状态", kind: "tile", answerItemId: "tile:last:dead", options: LAST_MOMENT_OPTIONS.truth },
      { id: "wording", label: "共同措辞", kind: "tile", answerItemId: "tile:last:lost-consciousness", options: LAST_MOMENT_OPTIONS.wording },
      { id: "last-verdict", label: "证词结论", kind: "tile", answerItemId: "tile:last:all-lied", options: LAST_MOMENT_OPTIONS.verdict },
    ],
    requiredEvidenceIds: CHAPTER_ONE_STORY_IDS.map((storyId) => `${storyId}-terminal` as ChapterOneEvidenceId),
    requiredSolvedPuzzleIds: [],
    success: "九段故事都避开了死亡，并共同把死亡改写成“失去意识”。",
  },
  "rule-reversal": {
    id: "rule-reversal",
    tab: "纸背",
    title: "把规则的主语重新读一遍",
    instruction: "先闭合前三页，再把人羊的原话放回“所有讲故事的人”这一范围。",
    slots: [
      { id: "exclusive-rule", label: "唯一说谎者规则", kind: "evidence", answerItemId: "rule-exclusive-liar" },
      { id: "host-story", label: "额外的故事", kind: "evidence", answerItemId: "host-story" },
      { id: "scope", label: "规则范围", kind: "tile", answerItemId: "tile:rule:storytellers", options: RULE_OPTIONS.scope },
      { id: "certain", label: "唯一确定对象", kind: "tile", answerItemId: "tile:rule:human-sheep", options: RULE_OPTIONS.certain },
    ],
    requiredEvidenceIds: ["rule-exclusive-liar", "host-story"],
    requiredSolvedPuzzleIds: ["case-thread", "air-ledger", "last-moment"],
    success: "人羊也讲了故事。九名参与者都说谎时，唯一能被规则百分之百锁定的名字是人羊。",
  },
};

export const CHAPTER_ONE_DRAFT_ITEM_IDS = Object.freeze([
  ...CHAPTER_ONE_EVIDENCE_IDS,
  ...Object.values(CHAPTER_ONE_DRAFT_SPECS).flatMap((draft) => draft.slots.flatMap((slot) => [
    slot.answerItemId,
    ...(slot.options ?? []).map((option) => option.id),
  ])),
].filter((itemId, index, all) => all.indexOf(itemId) === index)) as readonly ChapterOneDraftItemId[];

export function chapterOneDraftSpec(puzzleId: DeductionPuzzleId): ChapterOneDraftSpec {
  return CHAPTER_ONE_DRAFT_SPECS[puzzleId];
}

export function isChapterOneCharacterId(value: unknown): value is ChapterOneCharacterId {
  return typeof value === "string" && (CHAPTER_ONE_STORY_IDS as readonly string[]).includes(value);
}

export function isChapterOneEvidenceId(value: unknown): value is ChapterOneEvidenceId {
  return typeof value === "string" && (CHAPTER_ONE_EVIDENCE_IDS as readonly string[]).includes(value);
}

export function isChapterOneDraftItemId(value: unknown): value is ChapterOneDraftItemId {
  return typeof value === "string" && (CHAPTER_ONE_DRAFT_ITEM_IDS as readonly string[]).includes(value);
}

export function isChapterOnePuzzleId(value: unknown): value is DeductionPuzzleId {
  return typeof value === "string" && Object.hasOwn(CHAPTER_ONE_DRAFT_SPECS, value);
}

export function isChapterOneRoomClueId(value: unknown): value is RoomClueId {
  return typeof value === "string" && (CHAPTER_ONE_ROOM_CLUE_IDS as readonly string[]).includes(value);
}

export function isChapterOneSuspectId(value: unknown): value is (typeof CHAPTER_ONE_SUSPECT_IDS)[number] {
  return typeof value === "string" && (CHAPTER_ONE_SUSPECT_IDS as readonly string[]).includes(value);
}

export function challengeForStory(storyId: ChapterOneCharacterId) {
  return CROSS_EXAMINATIONS.find((challenge) => challenge.storyId === storyId);
}

export function roomClueById(clueId: RoomClueId) {
  return ROOM_CLUES.find((clue) => clue.id === clueId);
}

export function storyById(storyId: ChapterOneCharacterId) {
  return LIAR_GAME.stories.find((story) => story.id === storyId);
}
