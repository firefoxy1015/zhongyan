import Image from "next/image";
import { texture } from "../../game/art";
import { Speak, type Stage } from "../../game/Shell";
import { STORY_PORTRAITS } from "../../lib/story-chapters/canon";
import { storyVoiceAsset } from "../../lib/story-chapters/voice-assets";
import { sequences } from "../../lib/story-chapters/boards";
import styles from "./table.module.css";

const searchCost:Record<string,number>={dark:1,scatter:3,cans:1,slow:5,grab:5};
export function Warehouse({raw,move}:{raw:string;move:(v:string)=>void}) {
  const steps=raw ? raw.split(",") : [];
  const remaining=5-steps.reduce((sum,id)=>sum+searchCost[id],0);
  const last=steps.at(-1);
  const fallen=steps.includes("scatter");
  const dark=last==="dark";
  const report=last==="grab" ? "人鼠一侧身，挡在门外。还没有证据，凭什么搜她的身？" :
    last==="slow" ? "第十七只纸箱。门开了，身后还有大半个仓库没翻。" :
    last==="scatter" ? (steps.includes("dark") ? "摸黑推了一把，差点砸中自己。开灯一看，脚边滚来一排罐头。" :
      "货架接连砸下，纸箱都踩开了。几只铁罐滚到脚边。") :
    last==="cans" ? "标签写着「豆子」。沙沙……里头有东西。几十只密封的罐头，来得及全打开吗？" :
    dark ? (fallen ? "一片漆黑。箱子全散开了，可地上一点微光都没有。" :
      "没有微光。可是硬纸板不透光，箱子里面呢？") : "上百只纸箱，一盏白炽灯。要是「道」真的在这里……";
  const act=(id:string,label:string)=><button type="button" key={id} data-tile={id}
    disabled={!remaining || steps.includes(id)} onClick={()=>move([...steps,id].join(","))}>
    {label} <small>{searchCost[id]}′</small></button>;
  return <div className={styles.storeRoom} data-warehouse={remaining}>
    <div className={styles.storeStatus}>
      <b>推演 · 剩 {remaining} 分钟</b>
      <span aria-hidden="true">{Array.from({length:5},(_,i)=><i key={i} data-lit={i<remaining}/>)}</span>
    </div>
    <div className={styles.storeScene} data-scattered={fallen} data-blackout={dark}>
      <Image src="/art/requiem/shelves-v1.webp" alt="" width={960} height={540} unoptimized priority/>
      <Image src="/art/requiem/rubble-v1.webp" alt="" width={960} height={540} unoptimized priority/>
      {!fallen && act("scatter","推倒货架")}
      {!steps.includes("dark") && act("dark","关灯")}
      {fallen && !steps.includes("cans") && act("cans",dark ? "开灯查罐头" : "晃动罐头")}
    </div>
    <p key={raw} className={styles.storeReport} role="status">{report}</p>
    {!raw ? <div className={styles.storeOthers}>{act("slow","逐箱检查")}{act("grab","拦住人鼠")}</div> :
      <div className={styles.storePath}>{steps.map((s,i)=><span key={s}>{i+1} · {sequences.method[s] ??
        (s==="slow" ? "逐箱检查" : "拦住人鼠")}</span>)}</div>}
  </div>;
}

const interview = [
  ["大叔，你为什么要自愿成为「人猪」？","因为我要「赎罪」。有人告诉我，只要戴上面具，用游戏的方式送参与者去死，终有一日可以赎罪。"],
  ["什么叫做「赎罪」？","就是可以修改自己的过去，弥补之前所犯下的错误。毕竟所有的「生肖」都是「罪人」。"],
  ["所以，你有机会出去，却选择留下「赎罪」？","我不确定能不能出去，但我留下来了。毕竟留在这里会有一丝看不见的希望。"],
  ["从这里出去最快捷的方法是什么？","我不确定。三千六百个「道」显然是最缓慢的方法。要想探求真相，就想办法赢下「天」和「地」……不，只要赢过「地」就好了。想活下去，第一不要招惹「天」，第二不要对上「龙」。"],
];
const avoid = [["H","人"],["T","天"],["L","龙"],["E","地"]];

export function LastQuestions({raw,move,stage}:{raw:string;move:(v:string)=>void;stage:Stage}) {
  const n=Number(raw[0] ?? 0);
  const src=storyVoiceAsset("c07-pig-004")?.src;
  const picked=raw.slice(1);
  function ask() {
    stage.silence();
    move(String(n+1));
    stage.mixer.playSfx("revolver-click");
    if (!n) stage.speak(src);
  }
  return <div className={styles.exchange}>
    <div className={styles.answer} key={n}>
      <Image unoptimized src={texture(STORY_PORTRAITS["human-pig-unmasked"], true)} alt="摘下面具的人猪" width={240} height={360}/>
      <div aria-live="polite">
        <small>{n ? "第 "+n+" 问　·　咔，空膛。" : "人猪　·　他把轮盘转了一圈"}</small>
        {n>0 && <p>齐夏　{interview[n-1][0]}</p>}
        <p>“{n ? interview[n-1][1] : "就将一切交给「运」。"}”</p>
        {n===1 && <Speak stage={stage} src={src} title="再听「赎罪」"/>}
      </div>
    </div>
    {n<interview.length ? <button className="zy-btn" data-ask={n+1} onClick={ask}>
      问他　{interview[n][0]}
    </button> : <>
      <p>在手记里划掉他最后警告我避开的两个对手。</p>
      <div className={styles.stamps}>{avoid.map(([key,word])=>{
        const marked=picked.includes(key);
        return <button key={key} data-avoid={key} aria-pressed={marked} onClick={()=>move("4"+(marked ? picked.replace(key,"") : (picked+key).slice(-2)))}>
          {marked ? <s>{word}</s> : word}
        </button>;
      })}</div>
    </>}
    {n>1 && <details><summary>回想前面 {n-1} 次回答</summary>
      {interview.slice(0,n-1).map(([q,a])=><div key={q}><p>齐夏　{q}</p><p>人猪　{a}</p></div>)}
    </details>}
  </div>;
}

const bets=[
  ["one-dao","一颗「道」","赢了拿到一颗。输了，这笔门票不退。"],
  ["life","我的命","找错位置会死。人鼠也必须押上她的命。"],
  ["none","不押注","筹码还在我手中。得让她同意我先进去。"],
];
export function Wager({value,choose,target,dao}:{value:string;choose:(v:string)=>void;target:string;dao:number}) {
  const bet=bets.find(b=>b[0]===value);
  const life=value==="life";
  return <div className={styles.exchange}>
    <div className={styles.duel} data-stake={value}>
      <Image unoptimized width={200} height={300} src={texture(STORY_PORTRAITS.qixia, true)} alt="齐夏"/>
      <div>
        <small>齐夏　对　人鼠</small>
        <strong key={value}>{bet?.[1] ?? "待下注"}</strong>
        <small>目标　{target}</small>
      </div>
      <Image unoptimized width={200} height={300} src={texture(STORY_PORTRAITS["human-rat"], true)} alt="人鼠"/>
    </div>
    <div className={styles.stamps}>{bets.map(([key,text])=>
      <button key={key} aria-pressed={key===value} data-choice={key} onClick={()=>choose(key)}>{text}</button>)}</div>
    <p aria-live="polite" className={life ? "zy-error" : "zy-muted"}>
      {value==="one-dao" && <>余下 {dao-1} 颗。 </>}{bet?.[2] ?? "队伍持有 "+dao+" 颗「道」。可以换筹码，确认前不会扣除。"}
    </p>
  </div>;
}
