import { useState, type CSSProperties } from "react";
import Image from "next/image";
import { texture } from "../../game/art";
import { Icon } from "../../game/Icon";
import { STORY_PORTRAITS } from "../../lib/story-chapters/canon";
import { Embers, type Stage } from "../../game/Shell";
import styles from "./chapter-one.module.css";

const faces = ["han","zhang","li","lin","stranger","qixia","tiantian","qiao","xiao","zhao"];
const seatArt = faces.map(id => id==="stranger" ? "/art/requiem/stranger-v1.webp" : texture(STORY_PORTRAITS[id],true));
const seats = [
  "坐在对面的男人皱起眉头，视线一直落在山羊头身上。",
  "她指着座钟，说醒来和睡前都是十二点。她怀疑自己已经被关了二十四小时。",
  "穿黑色短袖的男人也发现了。他问山羊头，为什么只算九个人？",
  "年轻女人就在那个男人身边，神色有些不安。",
  "年轻人满脸尘土，却在幸福地微笑。他就在我身边。",
  "这是我的位置。齐夏……我为什么在这里？",
  "我左手边的女人正一脸警惕地打量着对面。",
  "花臂男人撑着桌子想站起来，腿却使不上力。他指着山羊头破口大骂。",
  "一个姑娘坐在健壮的男人身旁，手指微微发抖。",
  "穿白大褂的男人很冷静。他质疑那女人，怎么知道自己被关了二十四小时？",
];
const beats = [
  ["山羊头", "早安，九位。很高兴能在此与你们见面，你们已经在我面前沉睡了十二个小时了。"],
  ["齐夏", "九位？桌边明明有十个人。所有人都很不安，只有一个人例外。"],
  ["齐夏", "那个年轻人为什么在笑？山羊头绕到他背后，把手放在了他的后脑勺上。"],
  ["人羊", "之所以准备了十个人，是因为要用其中一人让你们安静下来。"],
  ["人羊", "我是「人羊」，而你们是「参与者」。我将你们聚在一起，是为了最终创造一个「神」。"],
  ["人羊", "请各位讲述抵达这里之前，最后发生的事。所有讲故事的人中，有且只有一位说谎者。"],
];

export function Prologue({ stage, dealt, deal, revealed, reveal, enter }: {
  stage: Stage; dealt: boolean; deal: () => void; revealed: boolean; reveal: () => void; enter: () => void;
}) {
  const [beat, setBeat] = useState(0);
  const [seat, see] = useState<number | null>(null);
  const [seen, inspect] = useState<number[]>([]);
  function next() {
    if (beat === 2) stage.mixer.playSfx("injury-hit");
    if (beat === 3) stage.mixer.playSfx("bell");
    if (beat === 5) {
      stage.mixer.playSfx("evidence-swap");
      deal();
    } else setBeat(beat + 1);
  }
  return <section className={styles.prologue} data-ch1-beat={dealt ? "deal" : beat}>
    <div className={styles.openingArt} aria-hidden="true"/>
    <Embers/>
    {!dealt && <button className={styles.skip} onClick={deal}>跳过序幕 <Icon name="begin" size={14}/></button>}
    {dealt ? <div className={styles.deal}>
      <div className={styles.dealBody}>
        <p className="zy-kicker">齐夏 · 仅你可见</p>
        <button type="button" className={styles.card} aria-label={revealed ? "收起身份牌" : "翻开身份牌"}
          aria-pressed={revealed} onClick={revealed ? enter : reveal}>
          <span className={styles.flip}>
            <span className={styles.back} />
            {revealed && <span className={styles.face}><small>你的身份</small><b>说谎者</b><Icon name="mask" size={25} /></span>}
          </span>
        </button>
        {revealed ? <>
          <p className="zy-copy">轮到我讲述时，必须说谎。<br/>可这张牌能证明其他人都说了实话吗？</p>
          <button className="zy-btn zy-primary" onClick={enter}>扣住卡片，开始游戏</button>
        </> : <button className="zy-btn zy-primary" onClick={reveal}>抽取身份牌</button>}
      </div>
    </div> : <>
      {beat === 1 && <div className={styles.seating}>
        <div className={styles.roundTable} aria-label="十个座位">
          <div>{seat === null ? <p>找出神情反常的人</p> :
            <Image key={seat} unoptimized src={seatArt[seat]}
              width={340} height={510} alt={"座位 "+(seat+1)} className={styles.seatFocus}/>}
          </div>
          {seats.map((_, i) => {
            const angle = Math.PI * .2 * i;
            return <button key={i} style={{ "--x": (50 + Math.sin(angle) * 46).toFixed(3) + "%", "--y": (50 - Math.cos(angle) * 45).toFixed(3) + "%", "--delay":i*45+"ms" } as CSSProperties}
              aria-label={i === 5 ? "齐夏本人" : "看向座位" + (i + 1)} data-opening-seat={i}
              data-seen={seen.includes(i)} aria-pressed={seat === i} onClick={() => {
                stage.mixer.playSfx("stone-drop");
                see(i);
                if (!seen.includes(i)) inspect([...seen, i]);
              }}>
                <Image src={seatArt[i]} unoptimized loading="eager" width={138} height={207} alt=""/>
                <span>{i === 5 ? "我" : i + 1}</span>
              </button>;
          })}
        </div>
      </div>}
      {beat === 2 && <div className={styles.stranger} role="img" aria-label="山羊头把手搭在微笑的年轻人头上"/>}
      {beat === 3 && <div className={styles.strike} aria-hidden="true" />}
      <article key={beat} className={styles.dialogue}>
        <div className={styles.speaker}>{beats[beat][0]}</div>
        {beat === 3 && <p className="zy-muted">一声闷响。年轻人倒在桌上，再也没有抬头。远处传来一声钟响。</p>}
        <p aria-live="polite">{beat === 1 && seat !== null ? seats[seat] : beats[beat][1]}</p>
        <div className={styles.dialogueBottom}>
          <span>{beat === 1 ? "已观察 " + seen.length + " / 10" : "面试房　·　十二点整"}</span>
          {beat === 1 && seat !== 4 ? <small>点击人像，环顾四周</small> :
            <button onClick={next}>{["环顾圆桌", "盯住他", "屏住呼吸", "抬起头", "听他讲规则", "接过卡片"][beat]}<Icon name="begin" size={16}/></button>}
        </div>
      </article>
    </>}
  </section>;
}
