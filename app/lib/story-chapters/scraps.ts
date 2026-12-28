// Rumours have no place in a witness statement. Each clause can be struck out
// independently. Never reuse a rumour as a line of dialogue or a journal fact.
export interface Scrap {
  scene: string;
  field: string;
  heading: string;
  lines: readonly [text:string, keep:boolean, hint:string][];
}

export const scraps: Scrap[] = [
  {
    scene:"c3-sword", field:"inference", heading:"韩一墨最后说了什么？",
    lines:[
      ["他喊过我的名字",true,"这句话我听到了。叫一个人和指认一个人是两件事。"],
      ["他认出我是凶手",false,"回到遗言里。他说过是谁动的手吗？"],
      ["他那时看不到刻字",true,"剑柄上的字刻在哪一面？"],
      ["他早就认得这把剑",true,"他两次叫出剑名，却根本看不到刻字。"],
    ],
  },
  {
    scene:"c6-return-store", field:"store-conclusion", heading:"赵医生这段话，能信到哪儿？",
    lines:[
      ["店里刚有人动过手",false,"握着木板不等于打过架。看地上有没有新血和打斗痕迹。"],
      ["李警官带走了那一颗",true,"赵医生指着对面的时候，还交代了门票的来历。"],
      ["章律师跟他去过对面",true,"再看一遍赵医生指的地方，数一数他提到了几个人。"],
      ["他们赢了，手里还有钱",false,"他说的可是「好像」。赢没赢、还剩几颗，他看见了吗？"],
    ],
  },
  {
    scene:"c6-human-pig-door", field:"fifty-two", heading:"墙角的划痕",
    lines:[
      ["这两笔既像数字也像字母",true,"试着把 5 和 2 连着读，再把它们当成两个首字母看看。"],
      ["一定是李尚武亲手留下的",false,"墙上没有署名。有谁见过他在这里写字？"],
      ["已经找到了离开的密码",false,"这里连一把锁也没有，怎么检验密码？"],
    ],
  },
  {
    scene:"c8-heavens-mouth", field:"death-cause", heading:"老吕的口述记录",
    lines:[
      ["分别时张山身上就有伤",true,"回忆他把那条熊臂丢过来的时候，谁在搀着他？"],
      ["今早他已经没有了呼吸",true,"老吕亲眼见到了他的样子。"],
      ["有人看见潇潇进过房间",false,"她杀过人。可老吕说过她来过这里吗？"],
      ["黑熊留下的伤一定致命",false,"受伤和死因是两回事。老吕可没有验过伤。"],
    ],
  },
  {
    scene:"c8-bell-anomaly", field:"mechanism", heading:"只留下两次钟响间的变化",
    lines:[
      ["李尚武趁我不备换了烟",false,"我看清的是烟的变化，还是他的手法？"],
      ["屏幕上的「嫁祸」消失了",true,"第二次钟声之后，还能在屏幕上找到这两个字吗？"],
      ["火机变了样",true,"塑料和金属在我手里可不是一种分量。"],
      ["我看见了发动回响的人",false,"看到了效果，不等于知道是谁做的。"],
    ],
  },
  {
    scene:"c9-two-recruitments", field:"spy-choice", heading:"老吕拿钱之后",
    lines:[
      ["阿目已经付清了报酬",false,"数一数地上的「道」，再听听阿目开出的价。"],
      ["老吕已替阿目办成了事",false,"答应拿钱和真正把信送到是两回事。"],
      ["地上只有一笔定金",true,"开价和落在地上的数量不一样。"],
      ["他还可以决定帮哪边",true,"这笔钱没有替他把信送出去。"],
    ],
  },
  {
    scene:"c10-left-without-dao", field:"known-board", heading:"照着学校的黑板誊一份",
    lines:[
      ["有几组编号",true,"我在黑板前停下来就是为了看清它们。"],
      ["有四个游戏的记录",true,"把游戏的数量和编号分开记。"],
      ["已经列完了城里所有游戏",false,"黑板只写了这几场，哪儿说过别处没有游戏？"],
    ],
  },
  {
    scene:"c10-two-year-taxi", field:"driver-status", heading:"车内的从业资格证",
    lines:[
      ["她和我一样从圆桌醒来",false,"从业证上哪一栏能说明她参加过面试？"],
      ["照片和眼前的女人相符",true,"把眼前的女人和她指的那张证件照比一比。"],
      ["证件上的姓名是许流年",true,"她抬手指了指副驾驶前面的证件。照片旁写着谁的名字？"],
      ["这能排除她是其他身份",false,"证件能确认长相，能说明她为什么在这座城里吗？"],
    ],
  },
  {
    scene:"c10-no-edge", field:"edge-conclusion", heading:"越过收费口",
    lines:[
      ["车已经驶出终焉之地",false,"穿过收费口之后，眼前是什么景象？"],
      ["前面还是城市与公路",true,"窗外并没有出现新的地貌。"],
      ["这座城永远没有尽头",false,"这趟车只走完了一段路，没看见尽头还不能证明没有尽头。"],
    ],
  },
  {
    scene:"c11-roundtable-again", field:"tenth-status", heading:"第十个人倒下的时候",
    lines:[
      ["这一次我又听见了钟",true,"两次坐到这里，我都听到了同一个声音。"],
      ["所有人死时都会响钟",false,"要是每一次死亡都响钟，千百个房间的钟声会停吗？"],
      ["他戴过生肖的面具",false,"再想想那个正在微笑的年轻人的脸。"],
      ["我怀疑他失去了回响",true,"江若雪提到，一种能力消失时也会响钟。这个猜想还值得保留。"],
    ],
  },
];

export const scrapFor = (field:string) => scraps.find(sheet=>sheet.field===field);
export function mistakes(sheet:Scrap, raw:string) {
  return sheet.lines.flatMap(([text,keep,hint],i)=>{
    if (raw[i] === (keep ? "1":"0")) return [];
    return [{index:i, text, hint}];
  });
}
