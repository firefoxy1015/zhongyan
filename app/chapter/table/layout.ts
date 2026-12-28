import { scrapFor } from "../../lib/story-chapters/scraps.ts";
import { outside, sequences } from "../../lib/story-chapters/boards.ts";
import type { StoryChapterState, StoryPuzzle, StoryPuzzleField, StoryScene } from "../../lib/story-chapters/types";

export type Move = { id:string; label:string; fields:StoryPuzzleField[] };
const titles: Record<string,string> = {
  trade:"处理鱼钩",physical:"剑从哪来",knowledge:"遗言",inference:"嫌疑",
  explorers:"外出四人",dao:"寄存",tester:"先遣",method:"搜索路线",wording:"圈出疑点",location:"先搜哪里",wager:"压上赌注",
  response:"他们的底线",plan:"下一局",front:"顶住铁板",guide:"发号施令",others:"身后八人",
  tickets:"投币",teams:"分队灯","first-hit":"第一只鞋","second-hit":"第二只鞋",
  first:"二十秒",second:"引开",third:"归零",stopper:"谁能叫停",years:"对时","year-conclusion":"判断",
  "food-cause":"食物",trigger:"转折点","dao-fate":"火光",sequence:"按时间排序",
  sense:"它靠什么",movement:"脚步",shelter:"退到哪里","fifty-two":"墙上的符号",deal:"交易",
  "random-order":"摸棋","ticket-owner":"谁来付钱",split:"分配黑白子",probability:"精确胜率",
  "silence-means":"手里的棋子",action:"最后留几颗",decline:"拒绝赌命","truth-map":"冷热眼镜",
  induction:"我对他说",pair:"他会挑什么",question:"问哪一句",keep:"留在手里",answers:"面具下的回答",
  "mask-action":"空面具",ranks:"排出层级","death-cause":"谁下的手",priority:"下一站",
  before:"钟响前",after:"钟响后",mechanism:"发生了什么","ox-ledger":"入场筹码",prisoners:"两个人",objects:"两件东西",
  "first-phase":"手铐","rescue-phase":"水缸",questions:"三问","zhang-line":"章晨泽","oldlu-condition":"老吕",
  "ticket-account":"四张门票","sender-zone":"发信范围",destructible:"销毁权限",timers:"倒计时",
  "jiang-response":"江若雪","amu-payment":"阿目开价","spy-choice":"老吕的立场",
  "receiver-action":"齐夏接手","sender-action":"林檎接手","final-action":"回到齐夏",
  opening:"抢先手",distance:"拉开距离","control-window":"谁能帮我","spy-slot":"奸细席","reward-custody":"装进谁的袋子",
  "bell-fact":"听她说的","ability-status":"我自己的分类","treatment-order":"记忆顺序","message-order":"短信",
  "money-purpose":"钱去了哪",relationship:"七年后",intent:"车里两个人",counter:"车内","roundtable-choice":"醒来后",
  "qixia-carry":"带什么走","known-board":"黑板","correct-day":"天数","ymwdh-tail":"YMWDH…",
  "walk-distance":"脚程","driver-status":"许流年","question-order":"追问司机","edge-conclusion":"收费口",
  "reality-conclusion":"我在哪","driver-identity":"谁在开车",cash:"购票",prize:"兑奖",tax:"税单","net-check":"核算",
  "home-conclusion":"最后的痕迹",rememberer:"谁还记得","tenth-status":"死去的人","memory-action":"翻开牌面","early-target":"肖冉","liar-target":"投票",
  "contract-scope":"能看见什么",defense:"挡住机关","rope-action":"现在！",transform:"处理药片","daily-dose":"分成几份",
  target:"期限与目标","first-reward":"四场奖励",handoff:"交给谁",core:"最先加入的三人","li-condition":"李尚武",
  "han-condition":"韩一墨","zhao-proposal":"赵海博","body-day":"肉身","mind-day":"精神",invite:"入队条件",
};

export function movesFor(scene:StoryScene,puzzle:StoryPuzzle):Move[] {
  if (scene.id==="c6-bell-trap") return [
    {id:"incident", label:"回忆现场", fields:puzzle.fields.slice(0,2)},
    {id:"dao-fate", label:"火光", fields:[puzzle.fields[2]]},
  ];
  if (scene.id==="c9-echo-boundary") return [{id:"witness",label:"话出自谁",fields:puzzle.fields.slice()}];
  if (scene.id==="c11-new-team") return [
    {id:"core",label:titles.core,fields:[puzzle.fields[0]]},
    {id:"promises",label:"两份承诺",fields:puzzle.fields.slice(1,3)},
    {id:"zhao-proposal",label:"最后的站位",fields:[puzzle.fields[3]]},
  ];
  if (scene.id==="c10-li-debt") return [
    {id:"money-purpose",label:"钱去了哪",fields:[puzzle.fields[0]]},
    {id:"ties",label:"勾连",fields:puzzle.fields.slice(1)},
  ];
  if (scene.id==="c9-double-lock-relay") return [{id:"relay",label:"铁盒交接",fields:puzzle.fields.slice()}];
  if (scene.id==="c6-share-ledger") return [{id:"bags",label:"四只布袋",fields:puzzle.fields.slice()}];
  if (scene.id==="c9-identity-cards") return [
    {id:"roles",label:"换牌",fields:puzzle.fields.slice(0,3)},
    {id:"ticket-account",label:"付门票",fields:[puzzle.fields[3]]},
  ];
  return puzzle.fields.map(f=>({id:f.id, label:titles[f.id] ?? f.label, fields:[f]}));
}

// Stable across save/reload, independent from the expected solution.
export function deal(field:StoryPuzzleField) {
  function order(value:string) {
    let seed=2166136261;
    for (const char of field.id+"/"+value) seed=Math.imul(seed ^ char.charCodeAt(0),16777619);
    return seed>>>0;
  }
  return [...field.options].sort((a,b)=>order(a.value)-order(b.value));
}

export const descriptions: Record<string,string> = {
  "home-conclusion":"翻看桌上这三件东西。哪一件还留着她动过手的痕迹？",
  "spy-slot":"地狗要带走江若雪。点名字，从队里撤下旧人，或把人接回身边。名额只有一个。",
  "reward-custody":"地狗把一包二十颗「道」扔在地上。我伤得太重，接下来把布包推向哪边？",
  promises:"点一个人，再把一句承诺交给他。选错了还能换。",
  "zhao-proposal":"赵医生开口了。替他安排还没站过来的两人，决定要不要让肖冉跟上。",
  target:"趁门还没有消失，记下人龙给我们的期限和全队的目标。",
  handoff:"等我们真的凑齐了，再问人龙，最后该把手里的「道」交给谁？",
  "year-conclusion":"先点来自最早年份的人，再点最晚的。我们彼此相隔了多久？",
  incident:"我还记得失控时的情形。哪些是亲身经历，哪些只是我的怀疑？",
  witness:"把她亲口说出的事和我的推测分开。每句话只能归在一边。",
  ties:"选一个人，点中间的事画出箭头。再换另一人。同一件事可以双向连线。",
  physical:"挑两件物证连在一起，同时检验两种指控：剑是从天上掉下来的，或者是我随身带来的。",
  knowledge:"再连两张线索，找出死者不可能在临死前才知道的事。再点可撤回。",
  inference:"现有的线索能证明什么？不要替死者说出他没说过的话。",
  prisoners:"让章晨泽和李尚武各自归位。水缸和手铐隔着一段距离。",
  objects:"把钥匙和水阀放到相应的位置。钥匙能开手铐，水阀能停住水。",
  "ox-ledger":"先拨出李尚武连赢三场后，手里一共有几颗「道」。",
  relay:"各自只能动自己的锁。四趟内在收信室取信，不能让江若雪看见。试推不计时。",
  destructible:"把每件货物按能否放入粉碎机分类。不能粉碎的只能送达。",
  date:"输入李尚武第一次蹲守张华南那天的日期，调出当晚的短信。",
  "ymwdh-tail":"拿起粉笔，在黑板上依次写出接下来的两个字母。",
  trade:"先把救命的东西交到同伴手里。身上的筹码，还得留够下一局用。",
  explorers:"点选准备离店的四个人。其余人留守，再点可以撤回。",dao:"每点一颗「道」，就在两队之间移交一次。选好留给李尚武的数量。",
  tester:"谁主动请缨，愿意冒险探清规则？",method:"直接点仓库中的物件。推演只有五分钟，用完前随时可以撤回。",
  wording:"从人鼠说的那句话里找出最值得怀疑的部分。",location:"她说完就会离开。门关上之前，我得先抓住什么？",
  wager:"我只有五分钟。刚才选的地方，值得拿什么去赌？",
  answers:"每问一句，他就扣一次扳机。听清他说的话，尤其是他改口的地方。",
  response:"我试着提议抢道。回想当时的表情，点出三人各自的态度。每选一次自动转到下一人。",
  plan:"下一次，谁先花一颗探规则？谁等看清局面再押命？在每个人面前放一张行动牌。",
  payment:"小眼镜来找我救人。各点一次，划出愿意付给我的那几份通关报酬。",
  "qixia-role":"张山堵在门口，我身边能派上用场的有什么？","qiao-role":"我已腾出距离。下一步，乔家劲往哪走？",
  "return-purse":"还一份救命之恩。想想铁板翻倒后发生的事，点一下你要扔回去的布袋。",
  stopper:"张山和乔家劲都没有罢手的意思。谁能一把分开他们？",
  "dao-fate":"每只布袋二十四颗。回想炉火亮了几次，把四只袋子放到最后看见它们的地方。",
  "silence-means":"我还蒙着眼。根据他的反应，点两颗棋子，推断它们的颜色。再点可以换色。",
  "truth-map":"替两副眼镜接上说话限制。现在还不知道谁戴哪副。",
  timers:"分别在两只计时器上写下倒计时开始时的分钟数。",
  opening:"章晨泽和老吕还没退到走廊另一头。我能先用什么争取时间？",
  distance:"肩膀受了伤，得和他们拉开距离。","control-window":"只剩一次脱身的机会。现在谁能牵制住对面？",
  "treatment-order":"凭记忆把这一夜的三件东西依次放回桌上。这是故事里的经历，不是急救指引。",
  "qixia-carry":"天亮后，我带走了什么？点随身的东西，把其他物件留在原处。",
  rememberer:"在场的人中，哪些人确定还记得上一次的事？点亮所有能确认的人。",
  defense:"九人分成三组。点组名改变这三块板的朝向。俯视图里的九个光点是我们，四面和头顶都要挡住。",
  tickets:"拨动筹码，支付我和同伴的门票。",teams:"点每个人的灯，在黄色与绿色之间切换。按刚才看到的灯光分队。",
  tool:"能挡住它的东西只有一件。",front:"谁能承受第一下冲撞？",guide:"顶住铁板的人看不到身后。",others:"把其余八人安排在铁板的掩护下。",
  "first-hit":"先让它回头。","second-hit":"它回过头，准备扑向我们。还有最后一只鞋。",
  first:"黑熊扑向倒地的我。把第一道命令交给谁？",second:"它还在看我。谁能把它从倒地的人身边引开？",third:"电子钟归零。现在，最后一次发令。",
  movement:"试走三小步，或改用另一种步法。留意灯光和身后的响声。",shelter:"带着同伴选一处过夜。离亮处还有一段路。",
  bags:"往四只袋里各装多少颗？总数要对，谁也不能多拿。",years:"点一个人，再把属于他的年份放在桌前。四个人都要对过。",
  sequence:"重排炉边发生的事。再点排过的位置可以撤回。",
  split:"拖动滑块分棋，点箭头移一颗。两碗不能空，尽量提高摸到黑子的胜率。",
  probability:"选碗的机会各占一半。把两只碗各自摸到黑子的概率取平均，结果要精确。",
  pair:"替人猪从两盒棋子里取两颗。选定后，点掌心可以放回。",action:"点要放回去的棋子。再点可以取回。我该留几颗？",
  question:"我举起一只手。林檎只能说黑色或白色，谁也不能暗示我。",keep:"点选想留下的棋子。另一颗就交给人猪。",
  before:"从柜台上挑一份，放进钟声响起前的记忆里。",after:"钟声消失后，我再看向他的手。现在那里有什么？",
  "amu-payment":"把口头承诺和已经落地的定金分开记。每次拨动五颗。",
  "mask-action":"面具只能处理一次。我还不知道接手一场游戏要付什么代价。",
  ranks:"从首领开始，依次点选二号和三号。","rescue-phase":"从脱铐开始，按章晨泽听见的动静排序。",questions:"我问过章晨泽哪三个问题？按先后摆好。",
  roles:"翻开四个人的牌，依次点两张交换。确认每个人在开局时拿到的身份。","ticket-account":"四个人的门票，刚才是谁一并掏出来的？",
  "message-order":"按时间排列手机旁发生的三件事。","question-order":"把对话放回正确的先后顺序。",
  cash:"先抄下购票之前的现金。单位：万元。",prize:"兑奖凭证上，税前奖金是多少？",tax:"税单里只算实际扣除的税款。","net-check":"写下拿到手的支票和这笔买卖总共损失的钱。单位：万元。",
  "walk-distance":"入夜前我走了多久、多远？在血画的地图上标记两个大概的数，按原话取整数。",
  "first-reward":"每一场结算一次。点四颗筹码，分给接过它们的人。再点能转交。",
  "memory-action":"翻开自己的牌。先看清楚，再决定这件事要告诉谁。",
  transform:"这是人蛇的虚构谜题。让十天里的每一份都包含相等的两种成分。","daily-dose":"从瓶里的全部药片出发，在盘上分份，每天取其中一份。",
  core:"齐夏已经在队中。点出最先答应同行的三人。",
  "body-day":"从身体第一次来到这里算起，今天是第几天？","mind-day":"只算自己记得的经历，又是第几天？",
};

export function label(option: { label:string; value:string }) {
  return option.label.replace("当前原文尚未揭示","现在还无法确定").replace("不存在的椅子","入口处的椅子")
    .replace("由章晨泽装入奖励袋","交给章晨泽保管").replace("当前证据不足","还看不出来")
    .replace("只显示标题","记下标题").replace("补写全部条款","凭猜测补齐条款");
}

export function summary(move:Move, state:StoryChapterState) {
  const reply = state.answers[move.fields[0].id];
  const value = state.pieces[move.id];
  if (value && move.id==="year-conclusion") {
    const dates=state.pieces.years?.split(",");
    return value.split("").map(i=>dates?.[+i] || "？").join(" — ");
  }
  if (value && move.id==="target") return value.replace(","," 天 / ")+" 颗";
  if (value && move.id==="promises") return ["李","韩"].map((who,i)=>who+" · "+(["谋划","冲锋","援手","报酬"][+value[i]] ?? "—")).join(" / ");
  if (value && move.id==="spy-slot") return ["老吕","江若雪"].filter((_,i)=>value[i]==="1").join("、");
  if (value && move.id==="home-conclusion") return ["相片","手机","衬衣"][+value[3]] || "已看 "+value.length+" 件";
  if (value && move.id==="incident") return "亲历 "+value.split("0").slice(1).length+" 件";
  if (value && move.id==="ties") return "已连 "+value.split("1").slice(1).length+" 条";
  if (value && scrapFor(move.id)) return "留下 "+(value.split("1").length-1)+" 行";
  if (move.id==="method" && (value==="slow" || value==="grab")) return value==="slow" ? "逐箱检查" : "拦住人鼠";
  if (value && sequences[move.id]) return value.split(",").map(v=>sequences[move.id][v]).join(" → ");
  if (value && move.id==="plan") return "试规则 "+(value.split("s").length-1)+" 人，赌命 "+(value.split("l").length-1)+" 人";
  if (value && move.id==="dao-fate") return "炉中 "+(value.split("f").length-1)*24+" 颗";
  if (value && move.id==="timers") return value.split(",").map(n=>(n || "—")+" 分钟").join(" / ");
  if (move.id==="answers" && value) return "已问 "+value[0]+" 次";
  if (move.id==="bags" && value) return "共 "+value.split(",").reduce((sum,v)=>sum+Number(v),0)+" 颗";
  if (move.id==="split" && value) return "左碗 "+value.replace(","," 黑 · ")+" 白";
  if (move.id==="probability" && value) return value.split(",").map(v=>v || "—").join(" / ");
  if (move.id==="physical" || move.id==="knowledge") {
    const names:Record<string,string>={ceiling:"头顶",voice:"遗言",blade:"剑身",engraving:"剑柄"};
    return value?.split(",").map(k=>names[k]).join(" ↔ ");
  }
  if (move.id==="daily-dose" && value) return value+" 份";
  if (move.id==="date" && value) return value;
  if (reply===outside) return "已摆放";
  const option = move.fields[0].options.find(o=>o.value===reply);
  return option ? label(option) : "";
}
