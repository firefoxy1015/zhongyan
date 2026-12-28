import type { StorySfxId } from "./audio-assets.ts";

interface StoryAnimationSpec {
  durationMs: number;
  skippableAfterMs: number;
  sfxIds: readonly StorySfxId[];
  caption: string;
}

export const STORY_ANIMATIONS = {
  "c3-hook-trade": { durationMs: 1800, skippableAfterMs: 350, sfxIds: ["store-door"], caption: "鱼钩落入医生掌心，一颗“道”留在肮脏床边。" },
  "c3-bell-sword": { durationMs: 3000, skippableAfterMs: 650, sfxIds: ["bell-sword"], caption: "黎明钟声炸响，黑色巨剑把韩一墨钉入地面。" },
  "c3-sword-board": { durationMs: 1900, skippableAfterMs: 350, sfxIds: ["team-split"], caption: "四条事实连接起来：死者认识自己看不到的剑名。" },
  "c3-team-split": { durationMs: 2200, skippableAfterMs: 400, sfxIds: ["team-split"], caption: "八个人在便利店门前分向两侧，一颗“道”抛给李尚武。" },
  "c4-warehouse-dark": { durationMs: 2200, skippableAfterMs: 400, sfxIds: ["wood-impact","light-switch"], caption: "货架倾倒，纸箱散落，灯灭后仓库没有任何金光。" },
  "c4-pocket-reveal": { durationMs: 1800, skippableAfterMs: 350, sfxIds: ["pocket-grab"], caption: "规则刚宣布，齐夏从人鼠上衣口袋取出“道”。" },
  "c4-zhuque-arrival": { durationMs: 3200, skippableAfterMs: 700, sfxIds: ["wing-warp"], caption: "朱雀执行了赌约。人鼠临死前退了门票，又交出自己的三颗「道」。" },
  "c4-team-oath": { durationMs: 1700, skippableAfterMs: 300, sfxIds: ["team-split"], caption: "三人拒绝杀人夺道，新的合作战术被写入手册。" },
  "c5-team-lights": { durationMs: 1900, skippableAfterMs: 350, sfxIds: ["team-lights"], caption: "黄绿灯停止闪烁，四名同伴被分入两座独立场地。" },
  "c5-bear-gate": { durationMs: 2800, skippableAfterMs: 600, sfxIds: ["bear-gate"], caption: "铁门升起，黑熊的白色月牙与饥饿眼神一同进入灯下。" },
  "c5-plate-formation": { durationMs: 2400, skippableAfterMs: 450, sfxIds: ["plate-hit"], caption: "圆板立起，十人排成纵列，铁板始终正对黑熊。" },
  "c5-shoe-bait": { durationMs: 1800, skippableAfterMs: 300, sfxIds: ["shoe-hit", "plate-hit"], caption: "两只运动鞋先后击中背部和鼻子，黑熊掉头冲回铁板。" },
  "c5-final-twenty": { durationMs: 3000, skippableAfterMs: 650, sfxIds: ["fight-impact", "countdown-zero", "bear-gate"], caption: "最后二十秒，目标连续转移；计时归零，黑熊被铁门后的力量拖走。" },
  "c5-dao-settlement": { durationMs: 2100, skippableAfterMs: 400, sfxIds: ["dao-spill"], caption: "十九人活着回来。四个人各领十九颗，再加上原来剩的那一颗。" },
  "c5-brain-fist": { durationMs: 2500, skippableAfterMs: 500, sfxIds: ["fight-impact", "plate-hit"], caption: "椅子碎裂；乔家劲接过正面对抗，地牛最终将两人抛开。" },
  "c6-ledger-share": { durationMs: 2100, skippableAfterMs: 450, sfxIds: ["ledger-clink"], caption: "九十六颗“道”分成四份，每人二十四颗。" },
  "c6-time-fracture": { durationMs: 2600, skippableAfterMs: 550, sfxIds: ["bell-collapse"], caption: "四个年份在同一张桌上错位：2006、2019、2022、2068。" },
  "c6-dao-burn": { durationMs: 3200, skippableAfterMs: 750, sfxIds: ["bell-collapse", "fire-burst"], caption: "钟声之后，四只布袋被投入火中；九十六颗“道”全部焚毁。" },
  "c6-gokudo-strike": { durationMs: 2800, skippableAfterMs: 650, sfxIds: ["wood-impact", "bell-collapse"], caption: "炉子里的木柴噼啪作响，齐夏没能赶在钉板落下前站起来。" },
  "c6-rule-gap": { durationMs: 1900, skippableAfterMs: 400, sfxIds: ["fire-burst"], caption: "先在活着时取走，再焚毁，最后杀人：裁判从头到尾没有露面。" },
  "c6-insect-wall": { durationMs: 2500, skippableAfterMs: 550, sfxIds: ["insect-scrape"], caption: "火光之外，空眼眶的人形生物伏在墙面，用声音锁定猎物。" },
  "c6-silent-retreat": { durationMs: 2700, skippableAfterMs: 600, sfxIds: ["insect-scrape", "store-door"], caption: "呼吸、脚步、衣料摩擦都被压到最低；四人缓慢退回亮着灯的便利店。" },
  "c7-stone-split": { durationMs: 2200, skippableAfterMs: 450, sfxIds: ["stone-drop"], caption: "一颗黑子单独入碗；其余九十九颗进入另一只碗，胜率落在九十九分之七十四。" },
  "c7-double-black": { durationMs: 1800, skippableAfterMs: 350, sfxIds: ["stone-drop", "ledger-clink"], caption: "两颗棋子同时摊开。人猪的沉默确认它们都是黑色。" },
  "c7-headset-lock": { durationMs: 2200, skippableAfterMs: 450, sfxIds: ["headset-lock", "revolver-click"], caption: "冰冷与灼热的眼镜锁住真假；拒绝赌命已不再是选项。" },
  "c7-one-each": { durationMs: 2100, skippableAfterMs: 450, sfxIds: ["stone-drop"], caption: "人猪反复预判后，亲手留下了一黑一白。" },
  "c7-truth-loop": { durationMs: 2600, skippableAfterMs: 550, sfxIds: ["headset-lock", "stone-drop"], caption: "真话经过说谎者，假话经过诚实者，两个回答都指向展示棋子的反面。" },
  "c7-final-shot": { durationMs: 6100, skippableAfterMs: 800, sfxIds: ["revolver-click", "revolver-shot"], caption: "第五个问题结束。门外只剩一声枪响，棋社里没有多出一颗“道”。" },
  "c8-mask-hidden": { durationMs: 1700, skippableAfterMs: 350, sfxIds: ["stone-drop"], caption: "空面具被藏到废弃桌板后。成为生肖是否需要考核、冒充会受到什么制裁，仍无人知道。" },
  "c8-blood-trail": { durationMs: 2200, skippableAfterMs: 450, sfxIds: ["water-rise"], caption: "新鲜血迹穿过街道，最终停在药店门口。" },
  "c8-evidence-swap": { durationMs: 2600, skippableAfterMs: 550, sfxIds: ["bell-collapse", "evidence-swap"], caption: "钟声前后，屏幕上的“嫁祸”消失；霉烟与塑料打火机变成干净的烟和旧金属火机。" },
  "c8-water-rise": { durationMs: 2800, skippableAfterMs: 600, sfxIds: ["water-rise", "headset-lock"], caption: "鱼缸水位不断升高；钥匙在水里，水阀却离被铐住的人两步。" },
  "c8-hand-sacrifice": { durationMs: 3200, skippableAfterMs: 800, sfxIds: ["metal-break", "glass-break"], caption: "手铐越收越紧。李尚武用无法撤回的代价抵达水阀，再击碎鱼缸救下章晨泽。" },
  "c8-team-form": { durationMs: 2200, skippableAfterMs: 450, sfxIds: ["ledger-clink", "team-form"], caption: "四颗“道”交到齐夏手中；新的四人队在三道问题后成立。" },
  "c9-card-deal": { durationMs: 2400, skippableAfterMs: 500, sfxIds: ["team-split", "headset-lock"], caption: "四张身份牌依次落定：发信人、收信人、人质与奸细。" },
  "c9-corridor-rules": { durationMs: 2300, skippableAfterMs: 500, sfxIds: ["headset-lock", "countdown-zero"], caption: "两条走廊、三分钟交接与三十分钟人质倒计时同时启动。" },
  "c9-two-offers": { durationMs: 2100, skippableAfterMs: 450, sfxIds: ["team-split", "ledger-clink"], caption: "林檎与阿目从两边争取奸细，老吕把筹码握在手里。" },
  "c9-double-lock": { durationMs: 3200, skippableAfterMs: 700, sfxIds: ["headset-lock", "metal-break"], caption: "金锁与银锁沿走廊往返，只有正确的交接顺序能让铁盒抵达收信人。" },
  "c9-code-unlock": { durationMs: 2600, skippableAfterMs: 550, sfxIds: ["headset-lock", "store-door"], caption: "密文完成位移，柜门终于打开，章晨泽获救。" },
  "c9-corridor-fight": { durationMs: 3400, skippableAfterMs: 850, sfxIds: ["fight-impact", "glass-break", "bell-collapse"], caption: "铁盒、外衣与碎玻璃在狭窄走廊交错；老吕用身体锁住持刀者。" },
  "c9-dog-settlement": { durationMs: 2600, skippableAfterMs: 550, sfxIds: ["ledger-clink", "dao-spill"], caption: "地狗按规则结算二十颗道；已死的老吕被等价抛弃，江若雪得以离场。" },
  "c9-echo-lines": { durationMs: 2300, skippableAfterMs: 500, sfxIds: ["bell-collapse", "evidence-swap"], caption: "江若雪只确认她听见过回响；其余关于能力的解释仍是齐夏的推测。" },
  "c10-wound-cautery": { durationMs: 2800, skippableAfterMs: 650, sfxIds: ["fire-burst", "wood-impact"], caption: "干木被点燃，旋转刀刃撕开的伤口在废弃按摩店里被强行止血。" },
  "c10-police-timeline": { durationMs: 2300, skippableAfterMs: 500, sfxIds: ["evidence-swap", "team-split"], caption: "短信、香烟与补给请求按时间排开，李尚武承认自己从一开始就在说谎。" },
  "c10-debt-wire": { durationMs: 2600, skippableAfterMs: 600, sfxIds: ["headset-lock", "fight-impact"], caption: "十万元旧债与萱萱的安危收紧成一根铁丝，车内两个人同时起了杀意。" },
  "c10-li-oath": { durationMs: 2700, skippableAfterMs: 600, sfxIds: ["bell-collapse", "team-form"], caption: "地震吞没车厢后，李尚武在圆桌醒来，决定用说谎尽量救下所有人。" },
  "c10-solo-departure": { durationMs: 2200, skippableAfterMs: 450, sfxIds: ["team-split", "store-door"], caption: "齐夏把二十颗奖励全部留下，带着血地图独自走向天堂口。" },
  "c10-wrong-answer": { durationMs: 2100, skippableAfterMs: 450, sfxIds: ["headset-lock", "evidence-swap"], caption: "“三天前”没有通过楚天秋的门槛；真正答案仍被留在门后。" },
  "c10-night-taxi": { durationMs: 2400, skippableAfterMs: 500, sfxIds: ["insect-scrape", "store-door"], caption: "发热的齐夏在夜路上找到出租车，许流年的回答像正常人，却处处不合常理。" },
  "c10-eyes-open": { durationMs: 3200, skippableAfterMs: 800, sfxIds: ["bell-collapse", "countdown-zero"], caption: "高速公路与楼群仍向远处延伸；齐夏带着没问完的问题第一次死在终焉。" },
  "c11-blue-sky-return": { durationMs: 2600, skippableAfterMs: 550, sfxIds: ["evidence-swap", "store-door"], caption: "瓦蓝天空重新出现，肩伤消失，日期回到地震前一天。" },
  "c11-lottery-ledger": { durationMs: 2500, skippableAfterMs: 550, sfxIds: ["ledger-clink", "dao-spill"], caption: "二百万现金换成一百九十万中奖彩票，扣税三十八万，支票净额一百五十二万。" },
  "c11-highway-lightwall": { durationMs: 2800, skippableAfterMs: 650, sfxIds: ["bell-collapse", "wing-warp"], caption: "青银高速上空裂开，光点落成光幕，车流被困到凌晨。" },
  "c11-stone-dodge": { durationMs: 2200, skippableAfterMs: 450, sfxIds: ["stone-drop", "fight-impact"], caption: "上一轮的死亡记忆让齐夏在巨石砸落前侧身闪开。" },
  "c11-ceiling-collapse": { durationMs: 3000, skippableAfterMs: 750, sfxIds: ["bell-collapse", "stone-drop"], caption: "单人生活的痕迹与小羊补丁互相冲突；天花板随后彻底坍塌。" },
  "c11-table-repeats": { durationMs: 2800, skippableAfterMs: 650, sfxIds: ["bell-collapse", "team-form"], caption: "动作、语气，和第一次一模一样。我记得。可其他人呢？" },
  "c11-secret-card": { durationMs: 2400, skippableAfterMs: 500, sfxIds: ["evidence-swap", "headset-lock"], caption: "身份牌先警告不要暴露记忆，随后文字变成“说谎者”。" },
  "c11-liar-verdict": { durationMs: 3000, skippableAfterMs: 700, sfxIds: ["evidence-swap", "revolver-shot"], caption: "选票又一次指向人羊，人羊以同样的方式结束游戏。" },
  "c11-contract-cone": { durationMs: 2800, skippableAfterMs: 600, sfxIds: ["evidence-swap", "plate-hit"], caption: "合同只露出标题；九块木板随后再次拼成雨后春笋。" },
  "c11-rope-reversal": { durationMs: 3200, skippableAfterMs: 800, sfxIds: ["fight-impact", "metal-break", "wood-impact"], caption: "第二支鱼叉连续折向韩一墨，乔家劲抓住绳索反向拉回。" },
  "c11-medicine-balance": { durationMs: 2600, skippableAfterMs: 550, sfxIds: ["headset-lock", "stone-drop"], caption: "二十片药被研碎混匀，再尽可能平均分成十份。" },
  "c11-dragon-settlement": { durationMs: 2600, skippableAfterMs: 550, sfxIds: ["dao-spill", "store-door"], caption: "四项考验换来四颗道；人龙身后的门缩小直至消失。" },
  "c11-nine-person-team": { durationMs: 2500, skippableAfterMs: 550, sfxIds: ["team-form", "ledger-clink"], caption: "九个人带着不同条件重新站到一起，四颗道由李尚武暂时保管。" },
  "c11-heaven-mouth": { durationMs: 2800, skippableAfterMs: 650, sfxIds: ["headset-lock", "team-form"], caption: "肉身第十一天、精神第四天。答案通过，九个人一起进入天堂口。" },
} as const satisfies Readonly<Record<string, StoryAnimationSpec>>;

export type StoryAnimationId = keyof typeof STORY_ANIMATIONS;

export function storyAnimationDuration(animationId: StoryAnimationId, reducedMotion: boolean) {
  const spec = STORY_ANIMATIONS[animationId];
  if (!spec) throw new Error(`Unknown story animation: ${animationId}`);
  return reducedMotion ? 80 : spec.durationMs + 100;
}
