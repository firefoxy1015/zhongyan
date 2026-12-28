import Image from "next/image";
import { texture } from "../game/art";
import { useEffect, useEffectEvent, useState } from "react";
import type { Stage } from "../game/Shell";
import { preferStillness } from "../lib/journey";
import { STORY_ANIMATIONS, storyAnimationDuration, type StoryAnimationId } from "../lib/story-chapters/animation";
import { four, hotel } from "../lib/story-chapters/boards";
import { STORY_PORTRAITS, STORY_PORTRAIT_NAMES } from "../lib/story-chapters/canon";
import { storyVoiceAsset } from "../lib/story-chapters/voice-assets";
import { Reenactment } from "./Reenactment";
import styles from "./story-chapter.module.css";

const montages:Partial<Record<StoryAnimationId,{cast:string[];labels?:string[]}>>={
  "c3-team-split":{cast:[...four,"li","zhao","xiao","zhang"],labels:["外出","外出","外出","外出","留守","留守","留守","留守"]},
  "c4-team-oath":{cast:four},
  "c5-team-lights":{cast:four,labels:["黄队","黄队","绿队","绿队"]},
  "c6-ledger-share":{cast:four,labels:four.map(()=>"24 道")},
  "c6-time-fracture":{cast:["qiao","tiantian","qixia","lin"],labels:["2006","2019","2022","2068"]},
  "c8-team-form":{cast:hotel},
  "c9-card-deal":{cast:hotel,labels:["收信人","发信人","人质","奸细"]},
  "c11-nine-person-team":{cast:[...four,"li","han","xiao","zhao","zhang"]},
};

function Montage({id,split}:{id:StoryAnimationId;split?:string}) {
  if (id==="c4-pocket-reveal") return <>
    <Image className={styles.rat} src={texture(STORY_PORTRAITS["human-rat"])} alt="人鼠" width={640} height={960} unoptimized priority/>
    <i/>
  </>;
  const cast=montages[id];
  if (!cast) return <Reenactment id={id} split={split}/>;
  return <div className={styles.montage} data-size={cast.cast.length}>
    {cast.cast.map((key,i)=><figure key={key} style={{animationDelay:(i*.105)+"s"}}>
      <Image unoptimized loading="eager" src={texture(STORY_PORTRAITS[key], true)} width={360} height={540} alt={STORY_PORTRAIT_NAMES[key]}/>
      <figcaption>{STORY_PORTRAIT_NAMES[key]}{cast.labels && <b>{cast.labels[i]}</b>}</figcaption>
    </figure>)}
  </div>;
}

type Props={
  shot:{animationId:StoryAnimationId;image:string;caption?:string;split?:string};
  stage:Stage;
  replay:boolean;
  finish:()=>void;
};

export function StoryCinematic({shot,stage,replay,finish}:Props) {
  const id=shot.animationId;
  const animation=STORY_ANIMATIONS[id];
  const [canSkip,setCanSkip]=useState(replay);
  const [beat,setBeat]=useState(0);
  const last=id==="c7-final-shot";
  const {silence,speak,mixer}=stage;
  const end=useEffectEvent(finish);

  useEffect(()=>{
    silence();
    const timers:number[]=[];
    const at=(ms:number,fn:()=>void)=>timers.push(window.setTimeout(fn,ms));
    const fast=preferStillness() && !replay && !last;
    at(animation.skippableAfterMs,()=>setCanSkip(true));
    if (last) {
      // Locked clips: 2.256s and 1.248s. Leave a beat of silence before the door shuts.
      at(80,()=>speak(storyVoiceAsset("c07-qixia-007")?.src));
      at(2570,()=>mixer.playSfx("revolver-click"));
      at(3070,()=>{setBeat(1);speak(storyVoiceAsset("c07-pig-005")?.src);});
      at(4890,()=>{setBeat(2);mixer.playSfx("revolver-shot");});
    } else {
      const sounds=animation.sfxIds;
      sounds.forEach((sound,i)=>{
        if (fast && i) return;
        const delay = id==="c5-final-twenty" ? [0,2050,2420][i]
          : id==="c11-liar-verdict" ? [0,2050][i] : i*animation.durationMs/sounds.length;
        at(delay,()=>mixer.playSfx(sound));
      });
    }
    at(storyAnimationDuration(id,fast),()=>end());
    return ()=>{
      timers.forEach(t=>window.clearTimeout(t));
      if (!fast) mixer.stopEffects();
      if (last) silence();
    };
  },[animation,id,last,replay,silence,speak,mixer]);

  const speaker=beat===0 ? "qixia" : "human-pig-unmasked";
  const caption=last ? ["齐夏　“大叔，你觉得后悔吗？”","人猪　“谢谢你。”","门里传来一声枪响。"][beat] : shot.caption ?? animation.caption;
  return <section className={styles.cinematic} data-animation={id} data-beat={beat} aria-label="剧情动画" role="dialog">
    <div className={styles.cinematicFrame} style={{backgroundImage:"url("+texture(shot.image)+")"}}>
      {last ? beat<2 && <Image key={speaker} unoptimized priority className={styles.parting} width={400} height={600}
        src={texture(STORY_PORTRAITS[speaker], true)} alt={STORY_PORTRAIT_NAMES[speaker]}/> : <Montage id={id} split={shot.split}/>}
    </div>
    <footer>
      <p aria-live="polite">{caption}</p>
      <button className="zy-btn" disabled={!canSkip} onClick={finish}>
        {replay ? "结束重看" : canSkip ? "跳过动画" : "演出中…"}
      </button>
    </footer>
  </section>;
}
