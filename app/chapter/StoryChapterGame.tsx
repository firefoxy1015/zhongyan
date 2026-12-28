"use client";

import { useEffect, useReducer, useState } from "react";
import { Adventure, Ending, FindingList, type Line } from "../game/Adventure";
import { Icon } from "../game/Icon";
import { afterHydration, Hud, Loading, Modal, Speak, useStage, type Stage } from "../game/Shell";
import { gameStorage, rememberChapter, takeFreshRequest } from "../lib/journey";
import type { StoryAnimationId } from "../lib/story-chapters/animation";
import { StoryCinematic } from "./StoryCinematic";
import { STORY_IMAGE_ASSETS, STORY_STAGE_PROP_LABELS } from "../lib/story-chapters/assets";
import { bgmForStoryChapter } from "../lib/story-chapters/audio";
import { STORY_SPEAKER_NAMES, storyChapterSpec } from "../lib/story-chapters/canon";
import { findings, resolution, sceneDirection } from "../lib/story-chapters/direction";
import { initialStoryChapterState, sceneForState, storyChapterReducer } from "../lib/story-chapters/engine";
import { canEnterStoryChapter, createFreshStoryChapterSave, loadStorySave, saveStoryChapter } from "../lib/story-chapters/save";
import type { StoryChapterId, StoryChapterState, StoryDaoAccountId, StoryDaoLedger, StoryScene } from "../lib/story-chapters/types";
import { storyVoiceAsset } from "../lib/story-chapters/voice-assets";
import { ActionTable } from "./table/ActionTable";
import styles from "./story-chapter.module.css";

const endings: Partial<Record<StoryChapterId, string>> = {
  4:"三个人都没答应杀人夺道。这下我可以说出真正的计划了：同伴先试规则，有了把握，我再进去赌命。",
  6:"潇潇走了。炉火里只剩九十六颗「道」的灰烬。乔家劲和甜甜再也没能站起来。林檎跟着我走进棋社，我们还要找两个人。",
  7:"老吕收起第一局的十颗「道」。人猪答了我四个问题。我问到第五个的时候，他说了声谢谢。门关上了。",
  9:"江若雪跟我们走出了旅馆。章晨泽提着装有二十颗「道」的布袋。老吕的十一颗仍留在他身上。我们知道了钟为什么会响，却还不知道自己的回响是什么。",
  10:"越过收费口，路的尽头还是路。许流年握着方向盘，齐夏睁着眼睛，再也没能醒来。",
  11:"这一回，九个人一起走进了天堂口。李尚武拿着人龙交给我们的四颗「道」。楚天秋的条件，我们接受了。",
};

function Ledger({ ledger, chapter, after }: { ledger: StoryDaoLedger; chapter: StoryChapterId; after:boolean }) {
  const labels: Record<StoryDaoAccountId,string> = {
    qixiaParty:"齐夏队", liZhang:chapter>=6 ? "李、章 · 上次所见" : "李尚武保管",
    oldLu:after ? "老吕遗留" : "老吕个人", burned:"已焚毁", rewardBag:"章晨泽保管",
    interviewGroup:"九人共有",
  };
  return <div className={styles.ledger} aria-label="道账明细">
    {(Object.keys(labels) as StoryDaoAccountId[]).filter(id=>!!ledger[id] ||
      (chapter===11 ? id==="interviewGroup" : id==="qixiaParty")).map(id=>
      <div key={id} data-account={id}><small>{labels[id]}</small><b><Icon name="coin" size={16}/>{ledger[id] ?? 0}</b></div>)}
  </div>;
}

function linesFor(scene:StoryScene, phase:"before"|"after"|"archive"):Line[] {
  if (scene.id==="c7-atonement" && phase==="after") return [];
  const plan=sceneDirection(scene);
  const before=plan.first.map(index=>scene.dialogue[index]);
  const after=scene.dialogue.filter((_,index)=>!plan.first.includes(index));
  const lines=phase==="before" ? before : phase==="after" ? after : [...before,...after];
  return lines.map(line => ({id:line.id, who:STORY_SPEAKER_NAMES[line.speakerId], text:line.text, src:storyVoiceAsset(line.id)?.src}));
}

function Journal({ state, stage, after }: { state: StoryChapterState; stage: Stage; after:boolean }) {
  const chapter = storyChapterSpec(state.chapterId);
  const current=chapter.scenes.findIndex(s=>s.id===state.sceneId);
  return <div className="zy-stack">
    <Ledger chapter={state.chapterId} ledger={state.daoLedger} after={after}/>
    {chapter.scenes.slice(0,current+1).reverse().map(scene=>{
      const seen=findings(scene).filter(o=>state.observedIds.includes(o.id));
      const solved=state.solvedSceneIds.includes(scene.id) || scene.id!==state.sceneId;
      const lines=linesFor(scene,solved ? "archive" : "before");
      return <details key={scene.id} className={styles.memory} open={scene.id===state.sceneId}>
        <summary>{sceneDirection(scene).place}　·　{sceneDirection(scene).title}</summary>
        <div className="zy-stack">
          {seen.length ? <FindingList points={seen}/> : <p className="zy-muted">还没有查到线索。</p>}
          {solved && resolution(scene) && <p className="zy-copy">{resolution(scene)}</p>}
          {lines.map(line=><div key={line.id}><b>{line.who}</b><Speak stage={stage} src={line.src} />
            <p className="zy-copy">“{line.text}”</p></div>)}
        </div>
      </details>;
    })}
  </div>;
}

type Shot = { animationId: StoryAnimationId; image: string; caption?: string; split?:string };

function take(scene: StoryScene, split?:string): Shot | null {
  if (!scene.animationId) return null;
  const cut = scene.id==="c3-night" ? "/art/requiem/sword-v1.webp"
    : scene.id==="c4-rules" ? "/art/requiem/rubble-v1.webp" : sceneDirection(scene).image;
  return {animationId:scene.animationId,image:cut,split,caption:scene.id==="c6-gokudo" ? resolution(scene) : undefined};
}

export default function StoryChapterGame({ chapterId }: { chapterId: StoryChapterId }) {
  return <StoryChapterSession key={chapterId} chapterId={chapterId}/>;
}

function StoryChapterSession({ chapterId }: { chapterId: StoryChapterId }) {
  const [state, dispatch] = useReducer(storyChapterReducer, chapterId, initialStoryChapterState);
  const [entry, setEntry] = useState<"loading"|"locked"|"ready">("loading");
  const [replay, setReplay] = useState<Shot|null>(null);
  const [panel, setPanel] = useState<"help"|"move"|"ledger"|null>(null);
  const stage=useStage(bgmForStoryChapter(chapterId));
  const { silence, mixer } = stage;
  const chapter=storyChapterSpec(chapterId);
  const scene=sceneForState(state, chapter);
  const plan=sceneDirection(scene);
  const solved=state.solvedSceneIds.includes(scene.id);
  const live=state.status.kind==="animating" ? state.status.animationId : null;
  const index=chapter.scenes.indexOf(scene);
  const shot=live ? take(scene,state.pieces.split) : replay;
  const previous=chapter.scenes.slice(0,solved ? index+1 : index).reverse().find(s=>s.animationId);
  const after=chapterId===10 || (chapterId===9 && state.solvedSceneIds.includes("c9-blood-corridor"));

  useEffect(()=>afterHydration(()=>{
    const storage=gameStorage();
    if (!canEnterStoryChapter(storage,chapterId)) { setEntry("locked"); return; }
    const saved=takeFreshRequest() ? createFreshStoryChapterSave(storage,chapterId) : loadStorySave(storage)?.chapters[chapterId];
    dispatch({type:"RESTORE",state:saved ?? initialStoryChapterState(chapterId)});
    rememberChapter(storage,chapterId);
    setEntry("ready");
  }),[chapterId]);

  useEffect(()=>{
    if (entry==="ready") saveStoryChapter(gameStorage(),state);
  },[entry,state]);

  useEffect(()=>{
    if (state.status.kind==="death") { silence(); mixer.playSfx("bell-collapse"); }
    else if (state.status.kind==="complete") { silence(); mixer.playSfx("team-form"); }
  },[mixer,silence,state.status.kind]);
  if (entry!=="ready") return <Loading locked={entry==="locked"}/>;
  if (shot) return <main className="zy-game">
    <StoryCinematic key={shot.animationId} shot={shot} replay={!live} stage={stage}
      finish={()=>live ? dispatch({type:"ANIMATION_FINISHED",animationId:live}) : setReplay(null)}/>
  </main>;

  const help=()=>{silence();setPanel("help");};
  const close=()=>{silence();setPanel(null);};
  const chapterEnd=index===chapter.scenes.length-1;
  const decision=!!scene.puzzle && !solved;
  const action=!solved ? plan.verb : chapterEnd ? "收起手记" : "往前走";
  const deathReason=state.status.kind==="death" ? state.status.reason : "";
  const ledger=<Ledger ledger={state.daoLedger} chapter={chapterId} after={after}/>;
  const points=findings(scene);
  const run=()=>{
    if (decision) setPanel("move");
    else {close();mixer.playSfx("store-door"); dispatch({type:"ADVANCE"});}
  };

  return <main className="zy-game" data-story-chapter={chapterId}>
    <Hud id={chapterId} stage={stage} help={help}>
      <span className={styles.progress}>{index+1} / {chapter.scenes.length}</span>
      {state.status.kind==="playing" && <button className={styles.pressure} data-critical={state.pressure>=chapter.pressureLimit-2}
        aria-label="查看压力与道账" onClick={()=>{silence();setPanel("ledger");}}>
        压力 {state.pressure}/{chapter.pressureLimit}<Icon name="coin" size={15}/>
      </button>}
    </Hud>
    {state.status.kind==="death" ?
      <Ending stage={stage} chapter={chapterId} title={state.status.failureId.startsWith("pressure-") ? "判断崩溃" : "没能活下来"}
        backdrop={plan.image} retry={()=>{close(); dispatch({type:"RETRY_CHECKPOINT"});}}>
        <p>{state.status.reason}</p>
        {state.errors.filter(e=>!deathReason.includes(e.message)).map(e=><p key={e.fieldId} className="zy-error">{e.message}</p>)}
        <p className="zy-muted">回到「{sceneDirection(chapter.scenes.find(s=>s.id===(state.status.kind==="death" ? state.status.checkpointSceneId : state.checkpointSceneId)) ?? scene).title}」。本段压力和尝试次数重置。</p>
      </Ending> : state.status.kind==="complete" ?
      <Ending stage={stage} chapter={chapterId} title={chapter.completionTitle} next={chapter.nextChapterId} backdrop={plan.image}>
        <p>{endings[chapterId] ?? chapter.completionText}</p>
        {ledger}
        {chapterId===11 && <p className="zy-muted">本卷完　·　已走完十一章</p>}
      </Ending> :
      <Adventure key={scene.id+String(solved)} background={solved && scene.id==="c4-rules" ? "/art/requiem/rubble-v1.webp" : plan.image} heading={plan.title}
        sceneId={scene.id} done={solved} location={plan.place + "　·　" + (index+1) + " / " + chapter.scenes.length}
        narration={solved ? resolution(scene) ?? plan.opening : plan.opening}
        portraits={scene.portraitIds} stage={stage} lines={linesFor(scene,solved ? "after" : "before")}
        points={points} found={state.observedIds} observe={observationId=>dispatch({type:"OBSERVE",observationId})}
        notes={<Journal stage={stage} state={state} after={after}/>} help={help}
        exhibits={solved ? [] : scene.stagePropAssetIds?.map(id=>({id,name:STORY_STAGE_PROP_LABELS[id] ?? "物证", photo:STORY_IMAGE_ASSETS[id].src}))}
        action={action} run={run} primaryIcon={decision ? "hand" : "begin"}
        replay={previous ? ()=>setReplay(take(previous,state.pieces.split)) : undefined} />}
    {state.status.kind==="playing" && decision && panel==="move" &&
      <ActionTable key={scene.id} stage={stage} scene={scene} state={state} dispatch={dispatch} close={close}/>}
    {panel==="ledger" && <Modal title="手上的「道」" kicker={chapter.title} close={close}>
      <div className="zy-stack">
        {ledger}
        <p className="zy-copy">分开保管的筹码不能重复计入。手记只记录我见过的数目。</p>
        <p className="zy-muted">压力 {state.pressure}/{chapter.pressureLimit}　·　到达上限会死亡</p>
      </div>
    </Modal>}
    {panel==="help" && <Modal title="眼见为实" kicker={chapter.title} close={close}>
      <div className="zy-stack zy-copy">
        <p>你是齐夏。先查看现场发光的标记，听在场的人说话。点立绘能细看人物；手记可以重读现场、回放已经听到的对话。</p>
        <p>查完这处现场，按右下角的指令动手。行动前可以反复摆放、撤回和返回现场，不会增加压力。</p>
        <p>确认后才会承担后果。一般失误会标出冲突和原因，压力到 {chapter.pressureLimit} 时死亡。标有「有致命选择」的局面可能当场死亡。限定次数的机关用尽机会也会失败。</p>
        <p>死后能从检查点重试。进度跟随操作自动保存。</p>
      </div>
    </Modal>}
  </main>;
}
