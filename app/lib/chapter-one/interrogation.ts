import { challengeForStory, storyById } from "./canon.ts";
import type { ChapterOneCharacterId as Person } from "./types.ts";

// The v1 keys still identify past attempts. Only phrases from the actual recording
// can be marked; the notes are Qi Xia's thoughts, never extra spoken lines.
type Detail = [fragment: string, doubt?: string];
const details: Record<Person, [Detail, Detail, Detail]> = {
  tiantian: [
    ["车里上班", "她用什么名字、在哪儿上班，都不影响广告牌落下来的那一刻。"],
    ["头探出车外"],
    ["晃得厉害", "我不怀疑地震。她亲眼看见落下来的东西时，自己躲在哪儿？"],
  ],
  qiao: [
    ["被人骗走了二百万", "钱能把几个人的经历串起来，却解释不了他是怎么活下来的。先记账。"],
    ["广东人", "地震的范围再广，也代替不了他自己的经历。我要找的是他身体上发生的事。"],
    ["撞上广告牌"],
  ],
  xiao: [
    ["地面一晃", "她说自己没站稳，这和其他人的叙述相符。"],
    ["陪孩子等家长", "问到家长的名字，也解释不了她和孩子当时怎么脱身。"],
    ["车就失控冲了过来"],
  ],
  zhao: [
    ["地震就来了", "手术室里也有震感。这件事没什么可疑的。"],
    ["先去处理病人", "病人的状况是另一个问题。我想知道医生本人还来不来得及撤走。"],
    ["被冲过来的医疗推车撞倒"],
  ],
  han: [
    ["小说的结局", "小说写没写完都一样，真正空白的是他的经历。"],
    ["怎么来到这里"],
    ["我记不清了", "地震的细节记不清还说得通。除了地震，他是不是还漏掉了整段经历？"],
  ],
  zhang: [
    ["被骗走了二百万元", "这笔钱值得比对，却不是她开车时亲身遇到的危险。"],
    ["开车去见他", "目的地可以以后查。先弄清她的车停在了哪里。"],
    ["把车顶进裂缝"],
  ],
  li: [
    ["蹲守一个诈骗犯", "蹲守是案子的进度。比起没出现的嫌疑人，车里还有谁？"],
    ["涉案金额高达二百万元", "金额对上不等于同一桩案子。先看看他脖颈上的痕迹。"],
    ["后座有人勒住了我"],
  ],
  lin: [
    ["整栋楼都在塌", "楼体垮了，有人在空地上也许能逃掉。她自己当时是什么处境？"],
    ["工作室在高层", "知道工作室在几楼不能说明她当时能不能逃生。"],
    ["自己被砸倒"],
  ],
  qixia: [
    ["职业骗子", "职业不能当证据。就算没人知道我的身份，我自己也知道家里出了什么事。"],
    ["最后到手一百四十万", "二百万和一百四十万并不冲突。洗钱要付代价，我没有隐瞒这笔差额。"],
    ["门廊倒塌"],
  ],
};

export const margins: Partial<Record<Person, string>> = {
  zhao: "他还提过，摔到地上没能站起来，手术室的天花板就裂开了。",
  zhang: "她还说，在见当事人之前，她已在整理这起案子的开庭资料。",
};

export function transcript(person: Person) {
  const words = storyById(person)!.testimony;
  const challenge = challengeForStory(person)!;
  const marks = details[person].map(([phrase, reason], index) => ({
    phrase, reason, index, start:words.indexOf(phrase), option:challenge.options[index],
  })).sort((a,b) => a.start - b.start);
  let start = 0;
  const spans = marks.map(mark => {
    const before = words.slice(start,mark.start);
    start = mark.start + mark.phrase.length;
    return { ...mark, before };
  });
  return { spans, rest:words.slice(start) };
}
