import { mistakes, scrapFor } from "./scraps.ts";
import { relayAnswers } from "./relay.ts";
import type { StoryChapterState, StoryScene } from "./types.ts";

// Boards retain the actual arrangement, not just a multiple-choice equivalent.
// A partial move clears the corresponding decision. An off-script arrangement
// is still a complete, playable move with its own feedback.
export type Pieces = Record<string,string>;
type Binding = { fields: string[]; read: (raw: string) => Pieces | undefined };
type BoardSet = Record<string, Record<string, Binding>>;

export const expedition = ["qixia","zhang","qiao","li","tiantian","xiao","zhao","lin"];
export const four = ["qixia","qiao","tiantian","lin"];
export const hotel = ["qixia","lin","zhang","old-lu"];
export const roles = ["发信人","收信人","人质","奸细"];
export const calendar = ["","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve"];
export const outside = "@table";
export const boardHints: Pieces = {
  physical:"这两处线索不能同时排除从天而降和随身携带。先查头顶，再想想它的分量。",
  knowledge:"再想想他说过的那个名字。以他倒下时的视线，能看见什么，不能看见什么？",
  prisoners:"一人湿透了，另一人没法离开墙。两人之间隔着玻璃。",
  objects:"章晨泽看得见钥匙，却用不上它。李尚武还差两步，够不到开关。",
  "ox-ledger":"每次有收入也有门票，加上两个人进第一场前的那颗。",
  "amu-payment":"阿目伸出的手里只有部分定金。别把他说的总数和老吕眼前的数目当成同一笔。",
  "walk-distance":"核对车灯亮起之前，地图上每一段用血画出的路线。时长和里程各取口述中的整数。",
  "first-reward":"人龙按完成的游戏数付账。想想当时是谁伸手接的，跟上一轮一样吗？",
  "receiver-action":"这一程盒子上没有锁。江若雪能直接取走信，得从上次交接开始换个办法。",
  "final-action":"已经来回两趟了。到手时若还挂着别人的锁，我就没法读信。想想谁能解开它。",
  destructible:"看地狗对铁盒的特殊要求，哪些东西送进机器会让整队无法继续？",
  date:"李尚武说过蹲守的日期。别拿七年后见面的时间或者地震那天来填。",
  "ymwdh-tail":"从年一直排到小时。接下来两个更短的时间单位，英文分别以什么开头？",
  "daily-dose":"把盘上的份数和十天一一对应。每一天都一样，还不能剩下。",
  trade:"鱼钩和线必须先到医生手里，还得处理这笔交易。回想店里唯一能换东西的筹码。",
  explorers:"看谁走到了那堵无形的墙这边。李尚武还得留在店里照看同伴。",
  dao:"两队都得留有机会进下一场游戏。李尚武只是暂时替我保管那一颗。",
  method:"关灯时还有箱子挡住视线吗？回想哪一次检查能排除整个房间，哪一次只能排除一只罐头。",
  tickets:"地牛按进门的人头收门票。我们一路从仓库走来了几个人？",
  teams:"我和乔家劲的灯相同。回看分队灯，另一边的两人也同色。",
  total:"总数要算上四份通关奖励和交易净收入，别漏了最初没用掉的那一颗。",
  "per-person":"四个布袋应该一样重，并且把原来的余数也分完。",
  years:"核对每个人亲口报的年份。有人把「因特网」当作新词，有人只在书里见过它。",
  sequence:"炉火亮起来的时候，乔家劲还睁着眼睛。再看布袋是在哪一步离开腰间的。",
  response:"回想我提起夺道时，谁变了脸色？另外两人有没有赞同？",
  plan:"四个人可以分担风险，但不能把命一次都押上。回想甜甜花一颗门票换来了什么。",
  payment:"是谁来求援的？他能代替正在逃跑的那个人担保，却不能代替整队。",
  "dao-fate":"炉子里有几次火光？再数一遍四人腰间还剩多少布袋。",
  "truth-map":"人猪给两副眼镜设了相反的限制。记住热和冷分别能说什么。",
  timers:"人质等到游戏结束，奸细每趟的时间比整场短。看清分钟和对象。",
  "qixia-carry":"看床边留了什么，又看看是谁拿起了那只装奖励的布包。",
  rememberer:"回到桌上后，有谁主动提过上一轮发生的事？相似的反应未必来自记忆。",
  defense:"分开的板之间留有缝隙。围到中间，回想上一轮春笋尖端的方向。",
  answers:"他中途改了口。听完「赢过谁」之后，还有两个不同的警告。",
  split:"这还不是最大胜率。让一只碗尽可能稳，同时少占用另一只碗里的黑子。",
  probability:"不要把黑子总数除以所有棋子数。先分别算两只碗里的黑子占比，再把两个分数相加，除以二。",
  ranks:"老吕提到的是首领、二号、三号，张山不是最先发号施令的人。",
  "rescue-phase":"回想章晨泽听到碎玻璃之前，水是否还在涨。铁丝隔着玻璃够不着。",
  questions:"先弄清离开的理由，再试探手段的底线。改变人生的错误留在最后。",
  sender:"发信人负责写信。看清最初的牌面和提出交换的人。",
  receiver:"齐夏与林檎只交换彼此的牌，另两人没换。",
  "hostage-spy":"只有两人换过牌。核对章晨泽和老吕起手的牌面。",
  "treatment-order":"回想这一晚，林檎先带回了什么，第二件事发出声音，最后你感到衣料收紧。",
  "message-order":"回消息时，小刘还在副驾驶。拿到烟钱后才下车。",
  "question-order":"从司机日常工作开始，再追问身体需要。她最后才想起停车多久。",
  cash:"原现金取自买票前的那笔钱，不是彩票奖金。",
  prize:"兑奖凭证上的才是税前奖金。",
  tax:"税额只看税单，不包含购票时的差价。",
  "net-check":"支票从票面奖金中扣税，净损失则要从购票前持有的现金算起。",
  "body-day":"肉身熬过的是完整的轮回。新一轮开始，别漏算今天。",
  "mind-day":"我的记忆止于第一次死亡。这次比当时又多经历了多久？",
  "year-conclusion":"把两端的年份再比一下，先点来自最早年份的人。四份回答不能说明穿越发生的原因。",
  "food-cause":"有人亲眼看见她下毒了吗？饭菜和身体异常之间缺了一条证据。",
  trigger:"我记得那声钟，记得不能动时周围的一切，也亲眼看着火堆爆出火星。",
  "bell-fact":"回想江若雪亲口提到的两件事。响钟可能意味着一种东西出现了，也可能正相反。",
  "ability-status":"对能力的归类和李尚武做过什么，究竟是谁在推断？",
  relationship:"顺着箭头读：谁把钱给了谁，谁让谁逃走，谁能说出孩子在哪个班？",
  intent:"留意铁丝勒住脖子之前，去隐蔽处的邀请。怀着杀意的只有后座那个人吗？",
  core:"消失过的那两位也在这一轮醒来了。想想最早提出和我合作的是谁。",
  "li-condition":"李警官不是怕再进一局。即便他活着回去，张华南的事就能一笔勾销吗？",
  "han-condition":"韩一墨不敢再下场。有没有一种办法，让他不进游戏也能帮到我们？",
  "zhao-proposal":"赵医生和章律师还在一边。他提出的办法，有助于大家互相照应吗？",
  target:"人龙说的是一个完整轮回的期限，目标是整个队伍要集齐的「道」。",
};

function numeric(v: string, max=999) { return /^(0|[1-9][0-9]{0,2})$/.test(v) && +v <= max; }
function vector(raw: string, n: number, max=999) {
  const parts = raw.split(",");
  return parts.length === n && parts.every(v => !v || numeric(v,max)) ? parts : null;
}
function binding(id: string, decode:(raw:string) => string | undefined): Binding {
  return {fields:[id],read:raw => {
    const result = decode(raw);
    return result === undefined ? undefined : {[id]:result};
  }};
}
function numberBoard(id: string, max=999, names?:string[]) {
  return binding(id, v => numeric(v,max) ? names?.[+v] ?? v : undefined);
}
function members(id: string, pool: string[], size:number, selected:string[], value:string) {
  return binding(id, raw => {
    const list = raw.split(",");
    if (!list.every(item=>pool.includes(item)) || list.length !== new Set(list).size || list.length > size) return;
    if (list.length < size) return "";
    return selected.every(item=>list.includes(item)) ? value : outside;
  });
}

export const sequences: Record<string, Record<string,string>> = {
  method:{dark:"关掉电灯",cans:"翻查罐头",scatter:"推倒货架"},
  sequence:{burn:"焚毁布袋",kill:"落下钉板",remove:"从腰间取走布袋"},
  ranks:{zhang:"张山",chu:"楚天秋",yun:"云瑶"},
  "rescue-phase":{glass:"击碎玻璃",wire:"解开铁丝",valve:"关掉水阀"},
  questions:{mistake:"人生中犯的错",exit:"离开的理由",kill:"杀人夺道的底线"},
  "treatment-order":{bandage:"布条",wood:"找到干木",fire:"火光"},
  "message-order":{reply:"回复第四条消息",away:"支走小刘买烟",sleep:"确认小刘睡着了"},
  "question-order":{parking:"上次停了多久？",passengers:"今天拉了几趟？",needs:"吃饭、睡觉呢？"},
};
function sequence(id:string) {
  const keys = Object.keys(sequences[id]);
  return binding(id, raw => {
    const items = raw.split(",");
    if (!items.every(i=>keys.includes(i)) || new Set(items).size !== items.length) return;
    if (items.length < keys.length) return "";
    return items.join("-").replace("sleep-reply-away","sleep-reply-send-away");
  });
}

export function bowlOdds(black:number,white:number) {
  const left = black + white;
  return left > 0 && left < 100 ? (black/left + (50-black)/(100-left)) / 2 : null;
}

const boards: BoardSet = {
  "c3-store":{trade:binding("trade", raw => {
    const moves: Pieces = {door:"follow-alone",leave:"leave-empty",hook:"",pay:"", "hook,pay":"take-hook-pay-dao","pay,hook":outside};
    return Object.hasOwn(moves,raw) ? moves[raw] : undefined;
  })},
  "c3-sword":{
    physical:members("physical",["ceiling","blade","engraving","voice"],2,["ceiling","blade"],"heavy-intact-ceiling"),
    knowledge:members("knowledge",["ceiling","blade","engraving","voice"],2,["engraving","voice"],"knew-unseen-name"),
  },
  "c3-split":{
    explorers:members("explorers",expedition,4,four,"qixia-qiao-tiantian-lin"),
    dao:binding("dao",raw=>numeric(raw,3) ? ["qixia-three","li-one-qixia-two","li-two-qixia-one",outside][+raw] : undefined),
  },
  "c4-rules":{method:binding("method",raw=>{
    if (raw==="slow") return "one-box-at-time";
    if (raw==="grab") return "grab-rat";
    return sequence("method").read(raw)?.method;
  })},
  "c4-strategy":{
    response:binding("response",raw=>{
      if (!/^[yn_]{3}$/.test(raw)) return;
      if (raw.includes("_")) return "";
      return raw==="nnn" ? "reject-killing" : raw==="yyy" ? "accept-killing" : raw==="nyy" ? "qiao-only" : outside;
    }),
    plan:binding("plan",raw=>{
      if (!/^[slm_]{4}$/.test(raw)) return;
      if (raw.includes("_")) return "";
      return raw==="lsss" ? "scout-then-life" : raw==="llll" ? "all-bet-life" : raw.includes("m") ? "murder" : outside;
    }),
  },
  "c5-rescue":{payment:binding("payment",raw=>{
    if (raw==="free" || raw==="all-yellow") return raw;
    if (!/^[01]{2}$/.test(raw)) return;
    return raw==="11" ? "two-rewards" : raw==="00" ? "" : outside;
  })},
  "c5-entry":{
    tickets:numberBoard("tickets",5,["zero","one","two","three","four","five"]),
    teams:binding("teams",raw=>/^[yg_]{4}$/.test(raw) ? raw.includes("_") ? "" : raw==="yygg" ? "qixia-qiao-yellow" : raw==="yyyy" ? "all-yellow" : outside : undefined),
  },
  "c6-share-ledger":{bags:{fields:["total","per-person"],read:raw=>{
    const parts = vector(raw,4);
    if (!parts) return;
    if (parts.some(v=>!v)) return {total:"","per-person":""};
    return {total:String(parts.reduce((n,v)=>n+Number(v),0)),"per-person":new Set(parts).size===1 ? parts[0] : outside};
  }}},
  "c6-different-years":{"year-conclusion":binding("year-conclusion",raw=>{
    if (!/^[0-3]{1,2}$/.test(raw) || raw[0]===raw[1]) return;
    return raw.length===1 ? "" : raw==="13" ? "different-times" : outside;
  }), years:binding("years",raw=>{
    const parts=raw.split(",");
    if (parts.length!==4 || parts.some(v=>!["","2006","2019","2022","2068"].includes(v))) return;
    return parts.includes("") ? "" : raw==="2022,2006,2019,2068" ? "qiao06-tian19-qi22-lin68" : outside;
  })},
  "c6-bell-trap":{incident:{fields:["food-cause","trigger"],read:raw=>{
    if (!/^[01_]{4}$/.test(raw)) return;
    if (raw.includes("_")) return {} as Pieces;
    return {"food-cause":raw[1]==="1" ? "not-proven" : outside,
      trigger:raw[0]+raw[2]+raw[3]==="000" ? "bell-ability" : outside};
  }},"dao-fate":binding("dao-fate",raw=>{
    if (!/^[fpb_]{4}$/.test(raw)) return;
    if (raw.includes("_")) return "";
    return raw==="ffff" ? "all-burned" : raw==="pppp" ? "xiaoxiao-kept" :
      raw.split("b").length===2 ? "one-bag-hidden" : outside;
  })},
  "c6-rule-gap":{sequence:sequence("sequence")},
  "c6-silent-retreat":{movement:binding("movement",raw=>{
    if (raw==="shout-run" || raw==="dash-dark") return raw;
    if (/^[1-3]$/.test(raw)) return raw==="3" ? "slow-silent" : "";
  })},
  "c7-read-reaction":{
    "silence-means":binding("silence-means",raw=>{
      if (!/^[bw_]{2}$/.test(raw)) return;
      return raw.includes("_") ? "" : raw==="bb" ? "both-black" : raw==="ww" ? "both-white" : "one-each";
    }),
    action:binding("action",raw=>{
      if (raw==="more") return "show-again";
      if (!/^[01]{2}$/.test(raw)) return;
      return raw==="00" ? "" : raw==="11" ? "return-both" : "keep-one";
    }),
  },
  "c7-forced-wager":{"truth-map":binding("truth-map",raw=>{
    if (!/^[tf_]{2}$/.test(raw)) return;
    return raw.includes("_") ? "" : raw==="ft" ? "cold-lie-hot-truth" : raw==="tf" ? "cold-truth-hot-lie" : outside;
  })},
  "c7-force-one-of-each":{pair:binding("pair",raw=>{
    if (!/^[bw]{1,2}$/.test(raw)) return;
    if (raw.length<2) return "";
    return raw==="bb" ? "two-black" : raw==="ww" ? "two-white" : "one-black-one-white";
  })},
  "c7-atonement":{answers:binding("answers",raw=>{
    if (/^[1-3]$/.test(raw)) return "";
    if (!/^4[HETL]{0,2}$/.test(raw) || (raw.length===3 && raw[1]===raw[2])) return;
    if (raw.length<3) return "";
    return raw.includes("T") && raw.includes("L") ? "atonement-past-earth-avoid" : outside;
  })},
  "c7-optimal-split":{split:binding("split",raw=>{
    const nums=vector(raw,2,50);
    if (!nums || !nums.every(Boolean)) return;
    if (bowlOdds(+nums[0],+nums[1])===null) return "";
    if (["1,0","49,50"].includes(raw)) return "one-black-rest";
    if (["0,1","50,49"].includes(raw)) return "one-white-rest";
    return raw==="25,25" ? "half-half" : outside;
  }),probability:binding("probability",raw=>{
    const pair=vector(raw,2,999);
    if (!pair) return;
    if (!pair[0] || !+pair[1] || +pair[0]>+pair[1]) return "";
    const [n,d]=pair.map(Number);
    if (n*99===d*74) return "74/99";
    return n*2===d ? "1/2" : n*4===d*3 ? "3/4" : outside;
  })},
  "c8-heavens-mouth":{ranks:sequence("ranks")},
  "c8-rabbit-reconstruction":{
    "ox-ledger":numberBoard("ox-ledger",10),
    prisoners:binding("prisoners",raw=>{
      if(!/^[tc_]{2}$/.test(raw))return;
      return raw.includes("_") ? "" : raw==="tc" ? "zhang-tank-li-cuff" : raw==="ct" ? "li-tank-zhang-cuff" : raw==="tt" ? "both-tank" : outside;
    }),
    objects:binding("objects",raw=>{
      if(!/^[tch_]{2}$/.test(raw))return;
      return raw.includes("_") ? "" : raw==="th" ? "key-tank-valve-two-steps" : raw==="ct" ? "key-li-valve-tank" : raw==="cc" ? "both-reachable" : outside;
    }),
  },
  "c8-sacrifice-sequence":{"rescue-phase":sequence("rescue-phase")},
  "c8-three-questions":{questions:sequence("questions")},
  "c9-identity-cards":{roles:{fields:["sender","receiver","hostage-spy"],read:raw=>{
    if (!/^[0123]{4}$/.test(raw) || new Set(raw).size!==4) return;
    return {sender:hotel[raw.indexOf("0")],receiver:hotel[raw.indexOf("1")],
      "hostage-spy":raw.endsWith("23") ? "zhang-oldlu" : raw.endsWith("32") ? "oldlu-zhang" : outside};
  }}},
  "c9-spy-rules":{timers:binding("timers",raw=>{
    const values=vector(raw,2,60);
    if (!values) return;
    return values.includes("") ? "" : raw==="3,30" ? "three-thirty" : raw==="30,3" ? "thirty-three" :
      raw==="10,10" ? "ten-only" : outside;
  }),destructible:binding("destructible",raw=>{
    if(!/^[01_]{4}$/.test(raw))return;
    return raw.includes("_") ? "" : raw==="1101" ? "letter-key-lock" : raw==="1111" ? "everything" : raw==="1000" ? "letter-only" : outside;
  })},
  "c9-two-recruitments":{"amu-payment":binding("amu-payment",raw=>{
    const amounts = vector(raw,2,20);
    if (!amounts || amounts.some(n=>+n%5!==0)) return;
    return amounts.includes("") ? "" : raw==="15,5" ? "fifteen-five" : raw==="5,5" ? "five-five" : raw==="20,15" ? "twenty-fifteen" : outside;
  })},
  "c9-double-lock-relay":{relay:{fields:["receiver-action","sender-action","final-action"],read:relayAnswers}},
  "c9-echo-boundary":{witness:{fields:["bell-fact","ability-status"],read:raw=>{
    if (!/^[01_]{4}$/.test(raw)) return;
    if (raw.includes("_")) return {} as Pieces;
    return {"bell-fact":raw[1]+raw[3]==="00" ? "heard-or-ended" : outside,
      "ability-status":raw[0]+raw[2]==="11" ? "qixia-inference" : outside};
  }}},
  "c10-li-debt":{ties:{fields:["relationship","intent"],read:raw=>{
    if (!/^(?:[01]{4}|____){2}$/.test(raw)) return;
    if (raw.includes("_")) return {} as Pieces;
    return {relationship:raw.slice(0,3)==="010" && raw.slice(4,7)==="101" ? "cover-and-blackmail" : outside,
      intent:raw[3]+raw[7]==="11" ? "mutual-kill" : outside};
  }}},
  "c10-massage-shelter":{"treatment-order":sequence("treatment-order")},
  "c10-left-without-dao":{"qixia-carry":binding("qixia-carry",raw=>{
    if (!/^[01]{4}$/.test(raw)) return;
    return raw==="0000" ? "" : raw==="1000" ? "map-zero-dao" : raw==="1100" ? "map-twenty" :
      raw==="1111" ? "all-thirty-five" : outside;
  })},
  "c10-li-confession":{
    date:binding("date",raw=>/^\d{1,8}$/.test(raw) ? raw.length===8 ? raw.slice(0,4)+"-"+raw.slice(4,6)+"-"+raw.slice(6) : "" : undefined),
    "message-order":sequence("message-order"),
  },
  "c10-wrong-day":{"ymwdh-tail":binding("ymwdh-tail",raw=>/^[MSDY]{1,2}$/.test(raw) ? raw.length===2 ? raw : "" : undefined)},
  "c10-two-year-taxi":{"walk-distance":binding("walk-distance",raw=>{
    const marks=vector(raw,2,60);
    if (!marks) return;
    return marks.includes("") ? "" : raw==="7,20" ? "seven-hours-twenty-km" : raw==="1,5" ? "one-hour-five-km" : raw==="48,50" ? "two-days-fifty-km" : outside;
  })},
  "c10-no-edge":{"question-order":sequence("question-order")},
  "c9-spy-settlement":{"spy-slot":binding("spy-slot",raw=>{
    if (!/^[01]{2}$/.test(raw)) return;
    return raw==="00" ? "" : raw==="01" ? "accept-jiang-drop-oldlu" : raw==="11" ? "accept-both" : "reject-jiang";
  })},
  "c11-empty-home":{"home-conclusion":binding("home-conclusion",raw=>{
    // The last digit is a separate decision, made only after seeing all three objects.
    const seen=raw.slice(0,3);
    if (!/^[012]{1,4}$/.test(raw) || new Set(seen).size!==seen.length) return;
    return ["yuan-never-existed","memory-false","reality-suspect"][Number(raw[3])] ?? "";
  })},
  "c11-roundtable-again":{rememberer:binding("rememberer",raw=>{
    if (!/^[01]{10}$/.test(raw)) return;
    if (!raw.includes("1")) return "";
    return raw==="1000000000" ? "qixia-only-confirmed" : raw==="1111111110" ? "all-nine" :
      raw.endsWith("1") ? "human-sheep" : outside;
  })},
  "c11-contract-and-cone":{defense:binding("defense",raw=>{
    if (raw==="walls") return "hide-corners";
    if (!/^[ois_]{9}$/.test(raw)) return;
    if (raw.includes("_")) return "";
    if (raw==="sssssssss") return "one-board-each";
    return raw==="iiiiiiiii" ? "nine-board-cone" : outside;
  })},
  "c11-lottery-ledger":{cash:numberBoard("cash"),prize:numberBoard("prize"),tax:numberBoard("tax"),
    "net-check":binding("net-check",raw=>{
      const pair = vector(raw,2);
      return pair ? pair.every(Boolean) ? pair.join("-") : "" : undefined;
    })},
  "c11-two-medicines":{
    transform:binding("transform",raw=>{
      if(raw==="draw")return "pick-random-two";
      if(raw==="shape")return "split-by-shape";
      if(raw==="mixed")return "grind-all-mix";
      return numeric(raw,4) ? "" : undefined;
    }),
    "daily-dose":binding("daily-dose",v=>numeric(v,20) && +v>0 ?
      +v===10 ? "ten-equal-portions" : +v===1 ? "one-dose" : +v===20 ? "twenty-portions" : outside : undefined),
  },
  "c11-human-dragon":{target:binding("target",raw=>{
    if (!/^(?:[1-9]\d?)?,(?:[1-9]\d{0,3})?$/.test(raw)) return;
    if (raw.startsWith(",") || raw.endsWith(",")) return "";
    return raw==="10,3600" ? "ten-3600" : outside;
  }),"first-reward":binding("first-reward",raw=>{
    if (!/^[lq_]{4}$/.test(raw)) return;
    if (raw.includes("_")) return "";
    return raw==="llll" ? "four-to-li" : outside;
  })},
  "c11-new-team":{
    core:members("core",expedition.slice(1).concat("han"),3,["qiao","tiantian","lin"],"qiao-tian-lin"),
    "zhao-proposal":binding("zhao-proposal",raw=>{
      if (!/^[01]{3}$/.test(raw)) return;
      return raw==="111" ? "nine-together" : raw[0]==="0" ? "expel-xiao" : raw==="100" ? "force-two-teams" : outside;
    }),
    promises:{fields:["li-condition","han-condition"],read:raw=>{
      if (!/^[0-3_]{2}$/.test(raw) || raw[0]===raw[1]) return;
      return {
        "li-condition":raw[0]==="_" ? "" : raw[0]==="2" ? "qixia-help" : raw[0]==="3" ? "free-dao" : outside,
        "han-condition":raw[1]==="_" ? "" : raw[1]==="0" ? "strategy-only" : raw[1]==="1" ? "front-fighter" : outside,
      };
    }},
  },
  "c11-heaven-mouth-invite":{"body-day":numberBoard("body-day",12,calendar),"mind-day":numberBoard("mind-day",12,calendar)},
};

export function usesPieces(scene:StoryScene, moveId:string) {
  return Object.hasOwn(boards[scene.id] ?? {},moveId) || scrapFor(moveId)?.scene===scene.id;
}

// Several different placements can all map to the same @table result.
export function arrangementKey(state: Pick<StoryChapterState,"answers"|"pieces">) {
  const sorted=(values:Pieces)=>Object.keys(values).sort().map(key=>[key,values[key]]);
  return JSON.stringify([sorted(state.answers),sorted(state.pieces)]);
}

// Resolve board moves atomically so a restored screen never grades a previous arrangement.
export function movePiece(scene: StoryScene, key: string, raw:string) {
  if (typeof raw!=="string" || raw.length>80) return;
  const sheet = scrapFor(key);
  if (sheet?.scene === scene.id) {
    const field=scene.puzzle?.fields.find(f=>f.id===key);
    if (!field) return;
    if (raw && (raw.length!==sheet.lines.length || /[^01]/.test(raw))) return;
    const result=mistakes(sheet,raw).length ? outside : field.correctValue;
    return {answers:raw ? {[key]:result} : {}, fields:[key]};
  }
  const sceneBindings=boards[scene.id];
  if (!sceneBindings || !Object.hasOwn(sceneBindings,key)) return;
  const control = sceneBindings[key];
  const values = raw ? control.read(raw) : {};
  if (!values) return;
  const answers: Pieces = {};
  for (const id of control.fields) {
    const field = scene.puzzle?.fields.find(f=>f.id===id);
    if (!field) return;
    if (values[id]) answers[id] = field.options.some(o=>o.value===values[id]) ? values[id] : outside;
  }
  return {answers,fields:control.fields};
}

export function restorePieces(scene: StoryScene, saved: unknown, answers: Pieces) {
  const result: Pieces = {};
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return result;
  for (const [key,raw] of Object.entries(saved)) {
    if (typeof raw!=="string" || !raw) continue;
    const move=movePiece(scene,key,raw);
    if (!move) continue;
    result[key]=raw;
    for (const id of move.fields) delete answers[id];
    Object.assign(answers,move.answers);
  }
  return result;
}
