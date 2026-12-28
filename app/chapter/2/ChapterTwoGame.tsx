"use client";

import Image from "next/image";
import { useEffect, useReducer, useState } from "react";
import { Adventure, Ending, FindingList, type Finding } from "../../game/Adventure";
import { Icon } from "../../game/Icon";
import { afterHydration, Hud, Loading, Modal, Speak, useStage } from "../../game/Shell";
import { CHAPTER_TWO_OBSERVATIONS, CORRIDOR_BEATS } from "../../lib/chapter-two/canon";
import { ANIMATION_SPECS, animationDuration } from "../../lib/chapter-two/animation";
import { assetFor, SCENE_BACKGROUND_ASSET } from "../../lib/chapter-two/assets";
import { chapterTwoReducer, initialChapterTwoState } from "../../lib/chapter-two/engine";
import { loadStorySave } from "../../lib/story-chapters/save";
import { canEnterChapterTwo, markChapterOneComplete, markChapterTwoComplete, prepareChapterTwoEntry, saveChapterTwo } from "../../lib/chapter-two/save";
import { selectChapterTwoView } from "../../lib/chapter-two/selectors";
import type { ChapterTwoAction, ChapterTwoAnimationId, ChapterTwoObservationId, ChapterTwoSceneId, ChapterTwoState } from "../../lib/chapter-two/types";
import { gameStorage, preferStillness, rememberChapter, takeFreshRequest } from "../../lib/journey";
import CinematicOverlay from "./CinematicOverlay";
import { Mechanisms } from "./Mechanisms";
import { currentDialogue, dialogueFor } from "./SceneDialogue";
import styles from "./chapter-two.module.css";

const script: Partial<Record<ChapterTwoSceneId,[string,string,string,string]>> = {
  aftermath:["一声枪响","人羊倒在圆桌旁。没有门，也没有人来接我们。先看看他留下了什么。","还原枪击","错误推断用时 1 分钟"],
  "hometown-map":["家乡的方向","“时钟一刻不停，四面皆有杀机。”人羊留下的文字要求九人朝家乡的方向转动一百次。","摊开地图","试错：向左 2 分钟，向右 1 分钟"],
  "shield-assembly":["雨后春笋","桌面裂成了十块。孔里的鱼叉在慢慢后退，背后的链条越来越紧。","架起桌板","合盾失败用时 1 分钟"],
  "harpoon-rescue":["收紧的绳","甜甜的手掌被刺穿。另一头，鱼叉正把韩一墨往墙上拖。","抢救韩一墨","再错四次，韩一墨就会被拖走"],
  "sky-death":["天降死亡","鱼叉尾端有字。新出现的九个孔洞就在头顶，脚下的地面开始震动。","调度九人","错误方案用时 2 分钟"],
  "yes-no":["是与非","木门开了。拉杆就在那个戴蛇面具的男人手边。肖冉抢先问他能不能放我们下来。他说：“否。”","组织提问","句子不完整不耗次数；三问用尽即死"],
  "zodiac-corridor":["门后的长廊","","向前走",""],
  "termination-reveal":["门外","一阵风吹进来。","走向广场",""],
};
const pins: Partial<Record<ChapterTwoObservationId,[string,number,number]>> = {
  "heart-shot":["枪伤",21,64], "preserved-mask":["面具",76,32],
  "wall-holes":["墙洞",12,26], "clock-quarter":["座钟",53,22], "rotating-table":["桌板",38,79], "nine-hometowns":["地名",88,79],
  "split-table":["把手",53,62], "harpoon-ropes":["绳索",25,36],
  "harpoon-tail-writing":["叉尾",10,80], "ceiling-nine-holes":["天花板",39,27], "square-board-handles":["方板",72,82],
  "sheep-dog-types":["署名",88,27], "shaft-door":["坑底",34,69], "snake-rules":["拉杆",69,48],
  "zodiac-masks":["面具",19,45], "human-dragon":["人龙",57,38], "dao-token":["小球",73,64], "termination-plaza":["广场",50,48],
};
function scenePoints(state: ChapterTwoState): Finding[] {
  return CHAPTER_TWO_OBSERVATIONS.filter(o => o.scene === state.scene && pins[o.id] &&
    (o.scene !== "zodiac-corridor" || ({ "zodiac-masks":2,"human-dragon":3,"dao-token":4 } as Record<string,number>)[o.id] === state.narrativeBeat)
  ).map(o => {
    const [name,x,y] = pins[o.id]!;
    return {id:o.id, name,x,y, cost:o.actionCost, text:o.observation};
  });
}
function cast(state: ChapterTwoState) {
  if (state.scene === "harpoon-rescue") return ["han","qixia","li","lin","qiao","tiantian"];
  if (state.scene === "sky-death") return ["lin","qiao","qixia","han"];
  if (state.scene === "yes-no") return ["human-snake","qixia","qiao","xiao"];
  if (state.scene === "zodiac-corridor" && !state.narrativeBeat) return ["qixia","human-snake","qiao"];
  if (state.scene === "zodiac-corridor" && state.narrativeBeat >= 3) return ["human-dragon","qixia","qiao"];
  return ["qixia","tiantian","qiao"];
}

export default function ChapterTwoGame() {
  const [state, dispatch] = useReducer(chapterTwoReducer,undefined,initialChapterTwoState);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [last, remember] = useState<ChapterTwoAnimationId | null>(null);
  const [replay, replayFrame] = useState<ChapterTwoAnimationId | null>(null);
  const [panel, show] = useState<"rules" | "puzzle" | null>(null);
  const { scene, status, narrativeBeat } = state;
  const stage = useStage(scene === "harpoon-rescue" || scene === "sky-death" || scene === "yes-no"
    ? "harpoon-crisis" : scene === "complete" || scene === "termination-reveal" ? "termination-reveal" : "room-tension");
  const { mixer, silence } = stage;
  const live = status.kind === "animating" ? status.animationId : null;
  const animation = live ?? replay;
  const { hud, failure } = selectChapterTwoView(state);
  const sceneId = scene + "-" + narrativeBeat;

  useEffect(() => afterHydration(()=>{
    const storage = gameStorage();
    const unlocked=canEnterChapterTwo(storage);
    if (!unlocked && !loadStorySave(storage)?.completedChapters.includes(1)) setLocked(true);
    else {
      if (!unlocked) markChapterOneComplete(storage);
      const entry = prepareChapterTwoEntry(storage,takeFreshRequest());
      dispatch({type:"RESTORE",state:entry});
      rememberChapter(storage,2);
    }
    setReady(true);
  }), []);
  useEffect(() => {
    if (!ready || locked) return;
    if (state.status.kind === "complete") markChapterTwoComplete(gameStorage(),state);
    else saveChapterTwo(gameStorage(),state);
  }, [locked,ready,state]);
  useEffect(() => {
    if (!animation) return;
    silence();
    const fast=preferStillness() && !!live;
    const { durationMs, sfxIds }=ANIMATION_SPECS[animation];
    const cues=sfxIds.slice(0, fast ? 1 : sfxIds.length).map((sound,index)=>
      window.setTimeout(()=>mixer.playSfx(sound),index*durationMs/sfxIds.length));
    const timer = window.setTimeout(() => {
      if (live) { remember(live); show(null); dispatch({type:"ANIMATION_FINISHED",animationId:live}); }
      else replayFrame(null);
    },animationDuration(animation,fast));
    return () => {
      window.clearTimeout(timer);
      cues.forEach(cue=>window.clearTimeout(cue));
      if (!fast) mixer.stopEffects();
    };
  },[animation, live, mixer, silence]);
  useEffect(() => {
    if (status.kind === "death") { silence(); mixer.playSfx("bell-collapse"); }
  }, [status.kind,mixer,silence]);

  function send(action: ChapterTwoAction) {
    if (action.type === "ROTATE_WEDGE") mixer.playSfx("stone-drop");
    else if (action.type === "APPLY_RESCUE_ACTION") mixer.playSfx("chain-wind");
    else if (action.type === "ADVANCE_NARRATIVE") mixer.playSfx("doors");
    else if (!action.type.startsWith("SUBMIT")) mixer.playSfx("evidence-swap");
    dispatch(action);
  }
  function observe(id: string) {
    const observationId = id as ChapterTwoObservationId;
    dispatch({type:"OBSERVE",observationId});
    dispatch({type:"RECORD",observationId});
  }
  if (!ready || locked) return <Loading locked={locked}/>;
  const points = scenePoints(state);
  const backdrop = scene === "aftermath" ? "/art/requiem/fall-v1.webp"
    : scene === "yes-no" ? "/art/requiem/pit-v1.webp"
    : ["hometown-map","shield-assembly","harpoon-rescue"].includes(scene) ? "/art/requiem/crank-v1.webp"
    : assetFor(SCENE_BACKGROUND_ASSET[scene] ?? "interview-room-damaged").src;
  const [heading, narration, action, cost] = script[scene] ?? script.aftermath!;
  const remaining = state.deadlineMinute !== null ? state.deadlineMinute - state.storyClockMinute : null;
  const risk = scene === "harpoon-rescue" ? state.dangerTicks >= 3 ? "再错一次韩一墨就会被拖走" : "还可承受 " + (3-state.dangerTicks) + " 次失误" : cost;
  const limit = remaining !== null ? "剩 " + remaining + " 分钟" : scene === "yes-no" ? "余 " + (3-state.questionCount) + " 问" : "";
  const injuries: Record<string,string> = {};
  for (const person of hud.injuries) injuries[person.characterId] = person.characterId === "han" ? "肩伤" : "掌伤";
  const help = () => { silence(); show("rules"); };
  const narrative = scene === "zodiac-corridor" || scene === "termination-reveal";
  const journal = <div className="zy-stack">
    <FindingList points={CHAPTER_TWO_OBSERVATIONS.filter(o => state.observedIds.includes(o.id)).map(o =>
      ({id:o.id, text:o.observation, name:o.label, x:0, y:0}))} />
    {!state.observedIds.length && <p>点亮现场标记后，线索会保存在这里。</p>}
    {dialogueFor(state).map(line => <div key={line.id}>
      <b>{line.who}</b><Speak stage={stage} src={line.src}/><p className="zy-copy">“{line.text}”</p>
    </div>)}
  </div>;
  return <main className="zy-game" data-chapter-two-scene={scene}>
    {!animation && <Hud stage={stage} id={2} help={help}>
      {hud.clockLabel && <span><Icon name="clock" size={17}/>{hud.clockLabel}</span>}
      {limit && <span>{limit}</span>}
      {state.daoCount > 0 && <span>道 × {state.daoCount}</span>}
    </Hud>}
    {!animation && (failure ? <Ending stage={stage} chapter={2} title={failure.title} backdrop={backdrop} button="从检查点重试"
      retry={() => { show(null); send({type:"RETRY_CHECKPOINT"}); }}>
      <p>{failure.description}</p>{state.errors.map(e => <p className="zy-error" key={e.fieldId}>{e.message}</p>)}
    </Ending> : scene === "complete" ? <Ending stage={stage} chapter={2} next={3} title="暗红的太阳" backdrop={backdrop}>
      <p>九人活着走出了房间。门在身后消失，齐夏手里攥着人龙给的四颗「道」。广场的电子屏亮了。</p>
      <p>我听到了「招灾」的回响。</p>
      {currentDialogue(state).map(line => <div key={line.id}>{line.who}　“{line.text}”<Speak stage={stage} src={line.src}/></div>)}
    </Ending> : <Adventure key={sceneId} second sceneId={sceneId} background={backdrop} location={hud.trialLabel}
      heading={heading} narration={scene === "zodiac-corridor" ? CORRIDOR_BEATS[narrativeBeat] : narration}
      points={points} found={state.observedIds} observe={observe} portraits={cast(state)} injuries={injuries}
      stage={stage} live={!animation} lines={currentDialogue(state)} notes={journal} help={help}
      replay={last ? () => replayFrame(last) : undefined}
      action={narrativeBeat === CORRIDOR_BEATS.length-1 ? "推开门" : action} primaryIcon={narrative ? "begin" : "hand"}
      run={() => narrative ? send({type:"ADVANCE_NARRATIVE"}) : show("puzzle")}/>)}
    {!animation && panel === "rules" && <Modal title="活着走出面试房" close={() => show(null)} kicker="四面杀机">
      <div className="zy-stack zy-copy">
        <p>先检查金色标记，再动手。手记可以重读线索、回听已听到的对话，不会重复消耗时间。</p>
        <p>座钟只在行动时前进。标有分钟数的线索只在首次调查消耗时间。到了机关发动的时刻还没有准备好，就会死。</p>
        <p>救援看绳索收紧的次数，问答看剩余问题数。致命失误可以从当段检查点重试。</p>
        {risk && <p className="zy-error">当前：{risk}。</p>}
      </div>
    </Modal>}
    {!failure && !animation && panel === "puzzle" && <Modal size="large" title={action}
      kicker={[limit,risk].filter(Boolean).join("　·　")} close={() => show(null)}
      footer={<>
        <div className={styles.errors} role="alert">{state.errors.map(e=><p key={e.fieldId}>{e.message}</p>)}</div>
        <button className="zy-btn" onClick={() => show(null)}>返回现场</button>
      </>}>
      <Mechanisms state={state} send={send}/>
      <details className={styles.evidence}>
        <summary>核对已查线索</summary>
        {scene === "hometown-map" && <Image src={assetFor("renyang-mask-inner").src} width={260} height={158} alt="羊皮面具内侧" unoptimized/>}
        <FindingList points={points.filter(p => state.observedIds.includes(p.id as ChapterTwoObservationId))}/>
      </details>
    </Modal>}
    {animation && <CinematicOverlay key={animation + (live ? "live" : "replay")} animationId={animation} replaying={!live}
      onSkip={() => { if (live) { remember(live); show(null); dispatch({type:"ANIMATION_FINISHED",animationId:live}); } else replayFrame(null); }}/>}
  </main>;
}
