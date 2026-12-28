import { CHARACTER_VOICE_PROFILES } from "../testimony-speech.ts";
import {
  CHAPTER_TWO_VOICE_PROFILES,
  CHAPTER_TWO_VOICE_VERSIONS,
} from "../chapter-two/voice-lines.ts";
import { STORY_CHAPTERS } from "./canon.ts";
import type { StorySpeakerId } from "./types.ts";

export const VOLCENGINE_SPEAKER_CATALOG_URL =
  "https://api.volcengine.com/api-docs/view?action=ListSpeakers&serviceCode=speech_saas_prod&version=2025-05-20";

export type StorySynthesisParams = Readonly<Record<string, string | number | boolean>>;

export interface StoryVoiceProfile {
  label: string;
  model: string;
  voiceId: string;
  voiceVersion: string;
  deliveryDirection: string;
  provider: "volcengine-doubao" | "minimax-clone";
  providerVoiceLabel: string;
  catalogUrl: string;
  synthesisParams: StorySynthesisParams;
}

export const STORY_VOICE_IDENTITY_REUSE = {
  "human-snake": {
    source: "chapter-02:renshe",
  },
  "human-dragon": {
    source: "chapter-02:renlong",
  },
} as const satisfies Readonly<
  Partial<Record<StorySpeakerId, { source: string }>>
>;

export const STORY_FIRST_RENDER_PROFILE_IDS = [
  "ground-dog",
  "jiang-ruoxue",
  "a-mu",
  "gold-hair",
  "bald",
  "zhang-huanan",
  "xiao-liu",
  "chu-tianqiu",
  "yun-yao",
  "jin-yuanxun",
  "xu-liunian",
  "taxi-driver",
  "lottery-clerk",
  "human-sheep",
] as const satisfies ReadonlyArray<StorySpeakerId>;

function doubaoProfile(
  base: {
    label: string;
    voiceId: string;
    deliveryDirection: string;
  },
  config: {
    voiceId?: string;
    voiceVersion: string;
    providerVoiceLabel: string;
    speedRatio: number;
    voiceInstruction?: string;
  },
): StoryVoiceProfile {
  const deliveryDirection = config.voiceInstruction ?? base.deliveryDirection;
  return {
    label: base.label,
    model: "doubao-tts-2.0",
    voiceId: config.voiceId ?? base.voiceId,
    voiceVersion: config.voiceVersion,
    deliveryDirection,
    provider: "volcengine-doubao",
    providerVoiceLabel: config.providerVoiceLabel,
    catalogUrl: VOLCENGINE_SPEAKER_CATALOG_URL,
    synthesisParams: {
      speed_ratio: config.speedRatio,
      voice_instruction: deliveryDirection,
    },
  };
}

export const STORY_VOICE_PROFILES: Readonly<Record<StorySpeakerId, StoryVoiceProfile>> = {
  qixia: doubaoProfile(CHARACTER_VOICE_PROFILES.qixia, {
    voiceVersion: "qixia-locked-v3",
    providerVoiceLabel: "云舟 2.0",
    speedRatio: 0.92,
    voiceInstruction: "成年男性，冷静低沉，像在审视证据；判断明确，情绪只在关键处短促加重，绝不使用女声。",
  }),
  qiao: {
    label: CHARACTER_VOICE_PROFILES.qiao.label,
    model: CHARACTER_VOICE_PROFILES.qiao.model,
    voiceId: CHARACTER_VOICE_PROFILES.qiao.voiceId,
    voiceVersion: "qiao-locked-hk-clone-v1",
    deliveryDirection: CHARACTER_VOICE_PROFILES.qiao.deliveryDirection,
    provider: "minimax-clone",
    providerVoiceLabel: "海螺克隆，香港粤语男声基底",
    catalogUrl: "https://platform.minimaxi.com/document/Announcement?key=66719005a427f0c8a5701643",
    synthesisParams: CHARACTER_VOICE_PROFILES.qiao.synthesisParams,
  },
  tiantian: doubaoProfile(CHARACTER_VOICE_PROFILES.tiantian, {
    voiceVersion: "tiantian-locked-v3",
    providerVoiceLabel: "甜美桃子 2.0",
    speedRatio: 1.02,
    voiceInstruction: "成年女性，甜美妩媚但不幼态；语气自然，遇到危险时收住笑意并显出真实紧张。",
  }),
  lin: doubaoProfile(CHARACTER_VOICE_PROFILES.lin, {
    voiceVersion: "lin-locked-v3",
    providerVoiceLabel: "温婉珊珊 2.0",
    speedRatio: 0.94,
    voiceInstruction: "成年女性，温和平静、观察敏锐，始终保留一点疏离感；不装可爱，不使用播音腔。",
  }),
  li: doubaoProfile(CHARACTER_VOICE_PROFILES.li, {
    voiceVersion: "li-locked-v3",
    providerVoiceLabel: "刘飞 2.0",
    speedRatio: 0.91,
    voiceInstruction: "成年男刑警，低沉强势、带审讯感；负伤后气息虚弱但仍保持职业克制。",
  }),
  zhao: doubaoProfile(CHARACTER_VOICE_PROFILES.zhao, {
    voiceVersion: "zhao-locked-v3",
    providerVoiceLabel: "大壹 2.0",
    speedRatio: 0.94,
    voiceInstruction: "成年男医生，清醒稳重、理性克制；解释判断时清楚简洁，不夸张表演。",
  }),
  han: doubaoProfile(CHARACTER_VOICE_PROFILES.han, {
    voiceVersion: "han-locked-v3",
    providerVoiceLabel: "儒雅逸辰 2.0",
    speedRatio: 0.9,
    voiceInstruction: "成年男作家，文气、迟疑、克制；面对死亡时声音发紧，但不歇斯底里。",
  }),
  zhang: doubaoProfile(CHARACTER_VOICE_PROFILES.zhang, {
    voiceVersion: "zhang-locked-v3",
    providerVoiceLabel: "知性灿灿 2.0",
    speedRatio: 0.96,
    voiceInstruction: "成年女律师，清冷理性、咬字利落；受创时仍努力组织事实，不使用柔弱撒娇腔。",
  }),
  xiao: doubaoProfile(CHARACTER_VOICE_PROFILES.xiao, {
    voiceVersion: "xiao-locked-v3",
    providerVoiceLabel: "邻家女孩 2.0",
    speedRatio: 0.97,
    voiceInstruction: "年轻女幼师，怯生、紧张、柔软；声音自然清楚，不使用卡通幼女腔。",
  }),
  "store-clerk": doubaoProfile(
    {
      label: "便利店员",
      voiceId: "zh_female_liuchangnv_uranus_bigtts",
      deliveryDirection: "成年女性，长期饥饿后的沙哑气声，思维迟钝；突然兴奋时加快，但不使用卡通腔。",
    },
    { voiceVersion: "store-clerk-locked-v2", providerVoiceLabel: "流畅女声 2.0", speedRatio: 0.86 },
  ),
  "human-rat": doubaoProfile(
    {
      label: "人鼠",
      voiceId: "zh_female_tianmeixiaoyuan_uranus_bigtts",
      deliveryDirection: "十几岁少女，声音清亮、礼貌、紧张；赌命时呼吸发颤，但不使用甜甜的成熟妩媚音色。",
    },
    { voiceVersion: "human-rat-locked-v2", providerVoiceLabel: "甜美小源 2.0", speedRatio: 1.04 },
  ),
  zhuque: doubaoProfile(
    {
      label: "朱雀",
      voiceId: "zh_male_sophie_uranus_bigtts",
      deliveryDirection: "成年男性，柔和漂亮却危险，像在安抚猎物；语速舒缓，不咆哮。",
    },
    { voiceVersion: "zhuque-locked-v2", providerVoiceLabel: "魅力苏菲 2.0", speedRatio: 0.84 },
  ),
  "ground-ox": doubaoProfile(
    {
      label: "地牛",
      voiceId: "zh_male_qingshuangnanda_uranus_bigtts",
      deliveryDirection: "成年男性，低沉平稳，像无情绪的规则播报器；停顿清楚，不做戏剧化起伏。",
    },
    { voiceVersion: "ground-ox-locked-v2", providerVoiceLabel: "清爽男大 2.0", speedRatio: 0.82 },
  ),
  "zhang-shan": doubaoProfile(
    {
      label: "张山",
      voiceId: "zh_male_sunwukong_uranus_bigtts",
      deliveryDirection: "成年北方男性，粗犷豪爽、气息强、直来直去；战后疲惫但不虚弱，不使用滑稽猴腔。",
    },
    { voiceVersion: "zhang-shan-locked-v2", providerVoiceLabel: "猴哥 2.0", speedRatio: 1.01 },
  ),
  "little-glasses": doubaoProfile(
    {
      label: "小眼镜",
      voiceId: "zh_male_shaonianzixin_uranus_bigtts",
      deliveryDirection: "年轻男性，语速略快，善良紧张；害怕时仍会主动站出来，不使用齐夏的冷沉声线。",
    },
    { voiceVersion: "little-glasses-locked-v2", providerVoiceLabel: "少年梓辛 2.0", speedRatio: 1.08 },
  ),
  xiaoxiao: doubaoProfile(
    {
      label: "潇潇",
      voiceId: "zh_female_qingxinnvsheng_uranus_bigtts",
      deliveryDirection: "年轻女性，起初平静朴素，随后显出冷漠偏执；威胁时克制而非尖叫，体格强壮但不刻意压低成男声。",
    },
    { voiceVersion: "xiaoxiao-locked-v1", providerVoiceLabel: "清新女声 2.0", speedRatio: 0.88 },
  ),
  "old-lu": doubaoProfile(
    {
      label: "老吕",
      voiceId: "zh_male_yuanboxiaoshu_uranus_bigtts",
      deliveryDirection: "矮胖中年男性，市井、爱抱怨、说话直；占便宜时带假笑，认真时收住油滑感。",
    },
    { voiceVersion: "old-lu-locked-v1", providerVoiceLabel: "渊博小叔 2.0", speedRatio: 1.06 },
  ),
  "human-pig": doubaoProfile(
    {
      label: "人猪",
      voiceId: "zh_male_shenyeboke_uranus_bigtts",
      deliveryDirection: "中年男性，隔着猪头面具仍沉稳清楚；主持赌局时压迫克制，最后赎罪时疲惫平静。",
    },
    { voiceVersion: "human-pig-locked-v1", providerVoiceLabel: "深夜播客 2.0", speedRatio: 0.86 },
  ),
  "human-rabbit": doubaoProfile(
    {
      label: "人兔",
      voiceId: "zh_female_meilinvyou_uranus_bigtts",
      deliveryDirection: "成年女性，妩媚轻佻、带危险的玩笑感；故意拖长关键词，但不能说成少女或儿童。",
    },
    { voiceVersion: "human-rabbit-locked-v1", providerVoiceLabel: "魅力女友 2.0", speedRatio: 0.91 },
  ),
  "ground-dog": doubaoProfile(
    {
      label: "地狗",
      voiceId: "zh_male_dongfanghaoran_uranus_bigtts",
      deliveryDirection: "成年男性，隔着犬首面具仍浑厚威严；宣读赌命规则时冷硬、精准，不咆哮也不带笑意。",
    },
    { voiceVersion: "ground-dog-locked-v1", providerVoiceLabel: "东方浩然 2.0", speedRatio: 0.86 },
  ),
  "jiang-ruoxue": doubaoProfile(
    {
      label: "江若雪",
      voiceId: "zh_female_gaolengyujie_uranus_bigtts",
      deliveryDirection: "成年女性，清冷警惕、思路敏捷；谈判时始终留有退路，解释回响时克制，不使用柔弱腔。",
    },
    { voiceVersion: "jiang-ruoxue-locked-v1", providerVoiceLabel: "高冷御姐 2.0", speedRatio: 0.95 },
  ),
  "a-mu": doubaoProfile(
    {
      label: "阿目",
      voiceId: "zh_male_fanjuanqingnian_uranus_bigtts",
      deliveryDirection: "成年男性，精明、市侩、出价时带压迫感；说话直接而短促，不使用滑稽或少年声线。",
    },
    { voiceVersion: "a-mu-locked-v1", providerVoiceLabel: "反卷青年 2.0", speedRatio: 1.02 },
  ),
  "gold-hair": doubaoProfile(
    {
      label: "金毛",
      voiceId: "zh_male_huolixiaoge_uranus_bigtts",
      deliveryDirection: "年轻男性，街头感强、急躁好斗；短句带挑衅和狠劲，但保持自然口语，不表演成卡通反派。",
    },
    { voiceVersion: "gold-hair-locked-v1", providerVoiceLabel: "活力小哥 2.0", speedRatio: 1.08 },
  ),
  bald: doubaoProfile(
    {
      label: "光头",
      voiceId: "zh_male_wennuanahu_uranus_bigtts",
      deliveryDirection: "壮年男性，粗粝厚实、寡言戒备；威胁时压低声线而不是吼叫，不使用温柔陪伴腔。",
    },
    { voiceVersion: "bald-locked-v1", providerVoiceLabel: "温暖阿虎 2.0", speedRatio: 0.9 },
  ),
  "zhang-huanan": doubaoProfile(
    {
      label: "张华南",
      voiceId: "zh_male_xuanyijieshuo_uranus_bigtts",
      deliveryDirection: "成年男性，油滑狠毒、惯于勒索；谈及萱萱时把威胁藏在平静口气里，不使用正义或警察腔。",
    },
    { voiceVersion: "zhang-huanan-locked-v1", providerVoiceLabel: "悬疑解说 2.0", speedRatio: 0.96 },
  ),
  "xiao-liu": doubaoProfile(
    {
      label: "小刘",
      voiceId: "zh_male_linjiananhai_uranus_bigtts",
      deliveryDirection: "年轻男警员，认真、青涩、服从纪律；第一次执行任务略显紧张，但吐字清楚，不使用老成低音。",
    },
    { voiceVersion: "xiao-liu-locked-v1", providerVoiceLabel: "邻家男孩 2.0", speedRatio: 1.01 },
  ),
  "chu-tianqiu": doubaoProfile(
    {
      label: "楚天秋",
      voiceId: "zh_male_youyoujunzi_uranus_bigtts",
      deliveryDirection: "成年男性，沉稳自信、掌控全局；隔门判断时语速从容、结论干脆，不故作神秘或拖长尾音。",
    },
    { voiceVersion: "chu-tianqiu-locked-v1", providerVoiceLabel: "悠悠君子 2.0", speedRatio: 0.89 },
  ),
  "yun-yao": doubaoProfile(
    {
      label: "云瑶",
      voiceId: "zh_female_qingchezizi_uranus_bigtts",
      deliveryDirection: "年轻女性，清澈冷静、执行力强；转述题目时客观利落，不撒娇，也不带客服式热情。",
    },
    { voiceVersion: "yun-yao-locked-v1", providerVoiceLabel: "清澈梓梓 2.0", speedRatio: 0.98 },
  ),
  "jin-yuanxun": doubaoProfile(
    {
      label: "金元勋",
      voiceId: "zh_male_yangguangqingnian_uranus_bigtts",
      deliveryDirection: "少年男性，爽朗但守规矩；负责接待和传话时清楚直接，不能使用女性声线或过分幼态的童声。",
    },
    { voiceVersion: "jin-yuanxun-locked-v1", providerVoiceLabel: "阳光青年 2.0", speedRatio: 1.03 },
  ),
  "xu-liunian": doubaoProfile(
    {
      label: "许流年",
      voiceId: "zh_female_xiaohe_uranus_bigtts",
      deliveryDirection: "成年女性，疲惫温和、带长期驾驶后的迟钝感；意识到两年空白时逐渐失控，但不尖叫表演。",
    },
    { voiceVersion: "xu-liunian-locked-v1", providerVoiceLabel: "小何 2.0", speedRatio: 0.91 },
  ),
  "taxi-driver": doubaoProfile(
    {
      label: "墨镜出租车司机",
      voiceId: "zh_male_jieshuoxiaoming_uranus_bigtts",
      deliveryDirection: "中年男性，普通职业司机的务实口吻；报里程和路况时略显不耐烦，清楚自然，不使用许流年的声线。",
    },
    { voiceVersion: "taxi-driver-locked-v1", providerVoiceLabel: "解说小明 2.0", speedRatio: 1.0 },
  ),
  "lottery-clerk": doubaoProfile(
    {
      label: "彩票中心工作人员",
      voiceId: "zh_female_kailangjiejie_uranus_bigtts",
      deliveryDirection: "成年女性，专业平稳的窗口工作人员；核验金额时清楚中性，不带悬疑暗示，也不使用甜美角色腔。",
    },
    { voiceVersion: "lottery-clerk-locked-v1", providerVoiceLabel: "开朗姐姐 2.0", speedRatio: 0.97 },
  ),
  "human-sheep": doubaoProfile(
    {
      label: "人羊",
      voiceId: "zh_male_aojiaobazong_uranus_bigtts",
      deliveryDirection: "成年男性，低沉压迫、像没有感情的规则宣告者；隔着羊首面具保持缓慢清晰，不咆哮、不显露善恶。",
    },
    { voiceVersion: "human-sheep-locked-first-voice-v1", providerVoiceLabel: "傲娇霸总 2.0", speedRatio: 0.82 },
  ),
  "human-snake": doubaoProfile(
    {
      label: CHAPTER_TWO_VOICE_PROFILES.renshe.label,
      voiceId: CHAPTER_TWO_VOICE_PROFILES.renshe.voiceId,
      deliveryDirection: CHAPTER_TWO_VOICE_PROFILES.renshe.deliveryDirection,
    },
    {
      voiceVersion: CHAPTER_TWO_VOICE_VERSIONS.renshe,
      providerVoiceLabel: CHAPTER_TWO_VOICE_PROFILES.renshe.timbre,
      speedRatio: 1,
    },
  ),
  "human-dragon": doubaoProfile(
    {
      label: CHAPTER_TWO_VOICE_PROFILES.renlong.label,
      voiceId: CHAPTER_TWO_VOICE_PROFILES.renlong.voiceId,
      deliveryDirection: CHAPTER_TWO_VOICE_PROFILES.renlong.deliveryDirection,
    },
    {
      voiceVersion: CHAPTER_TWO_VOICE_VERSIONS.renlong,
      providerVoiceLabel: CHAPTER_TWO_VOICE_PROFILES.renlong.timbre,
      speedRatio: 1,
    },
  ),
};

export const STORY_VOICE_LINES = Object.values(STORY_CHAPTERS).flatMap((chapter) =>
  chapter.scenes.flatMap((scene) => scene.dialogue.map((line) => ({ ...line, chapterId: chapter.id, sceneId: scene.id }))),
);

export type StoryVoiceLine = (typeof STORY_VOICE_LINES)[number];

export function storyVoiceLockPayload(line: StoryVoiceLine, profile = STORY_VOICE_PROFILES[line.speakerId]) {
  return {
    lineId: line.id,
    chapterId: line.chapterId,
    sceneId: line.sceneId,
    speakerId: line.speakerId,
    text: line.text,
    profile: {
      label: profile.label,
      model: profile.model,
      voiceId: profile.voiceId,
      voiceVersion: profile.voiceVersion,
      deliveryDirection: profile.deliveryDirection,
      provider: profile.provider,
      providerVoiceLabel: profile.providerVoiceLabel,
      catalogUrl: profile.catalogUrl,
      synthesisParams: profile.synthesisParams,
    },
  } as const;
}

export function storyVoiceLine(lineId: string) {
  return STORY_VOICE_LINES.find((line) => line.id === lineId);
}
