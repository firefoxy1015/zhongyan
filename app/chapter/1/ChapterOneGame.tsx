"use client";

import Link from "next/link";
import Image from "next/image";
import { texture } from "../../game/art";
import { Lens } from "../../game/Lens";
import { Fragment, useCallback, useEffect, useReducer, useRef, useState, type Dispatch } from "react";
import { Icon, type SymbolName } from "../../game/Icon";
import { afterHydration, Embers, Hud, Loading, Modal, SaveWarning, Speak, useStage, type Stage } from "../../game/Shell";
import type { RoomClueId } from "../../lib/deduction-game";
import {
  CANONICAL_LIAR_TARGET, CHAPTER_ONE_EVIDENCE_CARDS, CHAPTER_ONE_STORY_IDS, LIAR_GAME, challengeForStory,
  evidenceUnlockedByChallenge, evidenceUnlockedByTestimony, roomClueById, storyById,
} from "../../lib/chapter-one/canon";
import { margins, transcript } from "../../lib/chapter-one/interrogation";
import { chapterOneReducer, initialChapterOneState } from "../../lib/chapter-one/engine";
import { selectChapterOneView } from "../../lib/chapter-one/selectors";
import { clearChapterOneSession, loadChapterOneSession, saveChapterOneSession } from "../../lib/chapter-one/save";
import type { ChapterOneAction, ChapterOneCharacterId as Person, ChapterOneState } from "../../lib/chapter-one/types";
import { markChapterOneComplete } from "../../lib/chapter-two/save";
import { chapterPath, gameStorage, preferStillness, rememberChapter, takeFreshRequest } from "../../lib/journey";
import { CHARACTER_VOICE_PROFILES } from "../../lib/testimony-speech";
import { voiceAssetFor } from "../../lib/voice-assets";
import { DraftDesk } from "./DraftDesk";
import { Prologue } from "./Prologue";
import { RoomSketch, SketchNote } from "./RoomSketch";
import styles from "./chapter-one.module.css";

type Panel = "rules" | "notes" | "lens" | "draft" | "vote" | { person: Person } | { clue: RoomClueId } | null;
type Play = { state: ChapterOneState; stage: Stage; send: Dispatch<ChapterOneAction>; close: () => void };
const objects: { id: RoomClueId; name: string; icon: SymbolName; position: string }[] = [
  { id:"host-account", name:"人羊", icon:"mask", position:"50% 19%" },
  { id:"clock", name:"座钟", icon:"clock", position:"50% 69%" },
  { id:"wall-grid", name:"刻线", icon:"clue", position:"3% 37%" },
  { id:"headless-body", name:"血迹", icon:"eye", position:"98% 38%" },
  { id:"air-rate", name:"呼吸", icon:"quill", position:"1% 94%" },
  { id:"occupants", name:"席位", icon:"users", position:"87% 83%" },
];

function Portrait({ id, full = false }: { id: Person; full?: boolean }) {
  const voice = CHARACTER_VOICE_PROFILES[id];
  return <Image alt={voice.label} src={texture("/art/" + voice.portraitAsset + ".png", !full)}
    width={voice.portraitWidth} height={voice.portraitHeight} unoptimized loading="eager" />;
}

function Notes({ state, close, ask }: Pick<Play,"state" | "close"> & { ask: (id:Person) => void }) {
  const [tab, select] = useState(0);
  return <Modal title="齐夏的手记" kicker="随时查阅 · 不消耗时间" close={close}>
    <div className={styles.pages}>{["证物", "证词", "行动记录"].map((v,i) =>
      <button key={v} aria-pressed={tab === i} onClick={() => select(i)}>{v}</button>)}</div>
    <div className={styles.journal}>
      {tab === 0 && CHAPTER_ONE_EVIDENCE_CARDS.filter(c => state.unlockedEvidenceIds.includes(c.id)).map(c => <Fragment key={c.id}>
        <p><b>{c.kind}　·　{c.label}</b>{c.text}</p>
        {c.id==="room:wall-grid" && <SketchNote/>}
      </Fragment>)}
      {tab === 1 && (state.recordedStoryIds.length === 0 ? <p>选择桌边的人，记下他们的证词。</p> :
        state.recordedStoryIds.map(id => {
          const story = storyById(id)!;
          return <button key={id} onClick={() => ask(id)}><b>{story.name}　·　回听</b>{story.testimony}</button>;
        }))}
      {tab === 2 && state.history.slice().reverse().map(h => <p key={h.id}>{h.text}</p>)}
    </div>
  </Modal>;
}

function Rules({ close }: Pick<Play,"close">) {
  return <Modal title="如何活到一点" kicker="女娲游戏 · 第一场" close={close}
    footer={<button className="zy-btn zy-primary" onClick={close}>回到桌面</button>}>
    <div className="zy-stack zy-copy">
      <blockquote className={styles.quote}>“所有讲故事的人中，有且只有一位说谎者。”</blockquote>
      <p>你是齐夏。要让所有人都投给同一个人，必须证明谁一定说了谎，而不只是找出最可疑的人。</p>
      <ol className={styles.steps}>
        <li><b>查现场</b>点发光的标记，记下六处线索。</li>
        <li><b>听证词</b>点选九个席位，记录证词，划出原话中的疑点，再让齐夏追问。</li>
        <li><b>推演</b>在草稿上点选空位，再点手牌，也可以用鼠标拖牌。</li>
        <li><b>投票</b>完成四页推演后在纸上写下一个名字。投错会死，可从落笔前重试。</li>
      </ol>
      <p className={styles.alert}>只有行动才消耗时间。记录或有效追问用时 1 分钟，错问用时 3 分钟，推演错误用时 4 分钟并标出错处。细看、回听和摆牌都不计时。座钟到一点即死，需从抽牌前重来。</p>
    </div>
  </Modal>;
}

function Witness({ state, stage, person, send, close, ask }: Play & { person: Person; ask: (id:Person) => void }) {
  const story = storyById(person)!;
  const challenge = challengeForStory(person)!;
  const heard = state.recordedStoryIds.includes(person);
  const answered = state.challengedStoryIds.includes(person);
  const error = state.errors.find(e => e.scope === "challenge" && e.fieldId.startsWith(person + ":"));
  const index = CHAPTER_ONE_STORY_IDS.indexOf(person);
  const next = [...CHAPTER_ONE_STORY_IDS.slice(index+1), ...CHAPTER_ONE_STORY_IDS.slice(0,index)]
    .find(id => !state.challengedStoryIds.includes(id));
  const remembered = [...evidenceUnlockedByTestimony(person), ...(answered ? evidenceUnlockedByChallenge(person) : [])];
  const { spans, rest } = transcript(person);
  const [selected, select] = useState<string | null>(null);
  const focus = spans.find(span => span.option === selected);
  const probing = heard && !answered;
  const selection = useRef<HTMLParagraphElement>(null);
  const response = useRef<HTMLDivElement>(null);
  const mistake = useRef<HTMLParagraphElement>(null);
  const acted = useRef(false);
  useEffect(() => {
    if (!acted.current) return;
    acted.current = false;
    const target = answered ? response.current : error ? mistake.current : selection.current;
    if (!target) return;
    const bounds = target.closest(".zy-modal-content")?.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    if (bounds && (box.top < bounds.top || box.bottom + (answered || error ? 0 : 300) > bounds.bottom)) {
      target.scrollIntoView({ block: "start" });
    }
  }, [heard, answered, error]);
  function challengeWith(option: string) {
    acted.current = true;
    select(null);
    send({ type:"CHALLENGE_STORY", storyId:person, option });
    if (option === challenge.answer) stage.speak(voiceAssetFor(person,"followUp"));
    else stage.mixer.playSfx("clock-beam");
  }
  return <Modal title={story.name + "　·　" + story.occupation} kicker={"席位 " + String(index+1).padStart(2,"0") + " / 09　　剩余 " + (60-state.minutesUsed) + " 分钟"}
    close={close} size="large" extraClass={styles.witnessModal}
    footer={<>
      <Speak src={voiceAssetFor(person,"testimony")} stage={stage} title="播放证词"/>
      {!heard ? <button className="zy-btn zy-primary" onClick={() => {
        acted.current = true;
        stage.mixer.playSfx("evidence-swap");
        send({ type:"RECORD_TESTIMONY", storyId:person });
      }}>记录证词 · 1 分钟</button> : probing ?
        <button type="button" className="zy-btn zy-primary" disabled={!focus} data-question-confirm
          onClick={() => focus && challengeWith(focus.option)}>
          {!focus ? "先划出疑点" : person === "qixia" ? "重新回想" : "齐夏追问"}
        </button> : next ? <button className="zy-btn zy-primary" onClick={() => ask(next)}>下一位 · {storyById(next)?.name}</button> :
        <button className="zy-btn" onClick={close}>回到桌面</button>}
    </>}>
    <article className={styles.witness} data-ch1-witness-focus={person}>
      <figure className={styles.portrait}><Portrait id={person} full/></figure>
      <div className="zy-stack">
        {probing ? <>
          <p className="zy-kicker" ref={selection}>{person === "qixia" ? "哪一处我自己也不信？" : "齐夏 · 划出一句值得追问的原话"}</p>
          <p className="zy-muted">{state.minutesUsed>=57 ? "问错将超时。" : "划线可改。有效追问 1 分钟，问错 3 分钟。"}</p>
          {error && <p className="zy-error" ref={mistake} role="alert">{error.message} 已用 3 分钟。</p>}
        </> : <p className="zy-kicker">{person === "qixia" ? "轮到我了" : "当事人证词"}</p>}
        <blockquote className={styles.testimony}>“{!probing ? story.testimony : <>
          {spans.map(mark => {
            const rejected = state.rejectedChallengeKeys.includes(person + ":" + mark.option);
            return <Fragment key={mark.index}>{mark.before}<button data-quote={mark.index} type="button"
              aria-pressed={selected === mark.option} disabled={rejected}
              onClick={() => select(selected === mark.option ? null : mark.option)}>{mark.phrase}</button></Fragment>;
          })}{rest}
        </>}”</blockquote>
        {margins[person] && <p className={styles.marginNote}>齐夏手记　{margins[person]}</p>}
        {!heard ? <p className="zy-muted">记下证词，才能就其中一个细节{person === "qixia" ? "反思" : "追问"}。</p> :
          !answered ? <>
            <p className={styles.circled} role="status">{focus ? "「" + focus.phrase + "」" : "点证词中的金色词句，再确认。"}</p>
            {spans.filter(mark => state.rejectedChallengeKeys.includes(person+":"+mark.option) &&
              error?.fieldId!==person+":"+mark.option).map(mark =>
              <p key={mark.index} className="zy-muted">已排除「{mark.phrase}」　{mark.reason}</p>)}
          </> : <div className={styles.reaction} ref={response} aria-live="polite">
            <div className="zy-row"><b>齐夏</b><Speak stage={stage} src={voiceAssetFor(person,"followUp")} title={person === "qixia" ? "回听反思" : "重播齐夏追问"}/></div>
            <p className="zy-copy">{story.selfReflection ?? story.followUp}</p>
            <p className="zy-muted">{challenge.reaction}</p>
          </div>}
        {heard && remembered.length > 0 && <p className="zy-muted">已收录　{CHAPTER_ONE_EVIDENCE_CARDS.filter(c => remembered.includes(c.id)).map(c => c.label).join(" ／ ")}</p>}
      </div>
    </article>
  </Modal>;
}

function Observation({ state, stage, send, close, id }: Play & { id: RoomClueId }) {
  const clue = roomClueById(id)!;
  const collected = state.observedClueIds.includes(id);
  return <Modal title={clue.label} kicker={"现场观察　·　剩余 " + (60 - state.minutesUsed) + " 分钟"} close={close} size="small"
    footer={collected ? <button className="zy-btn" onClick={close}>已记录 · 返回</button> :
      <button className="zy-btn zy-primary" onClick={() => {
        stage.mixer.playSfx("evidence-swap");
        send({ type:"RECORD_OBSERVATION", clueId:id });
        close();
      }}>记下线索 · 1 分钟</button>}>
    <div data-ch1-observation-focus={id} className="zy-stack">
      {id==="wall-grid" ? <RoomSketch/> :
        <div className={styles.detailArt} data-object={id} style={{ backgroundPosition:objects.find(o => o.id === id)?.position }}>
          {id==="clock" && <span className={styles.clockHand} style={{ transform:"rotate(" + state.minutesUsed * 6 + "deg)" }}/>}
        </div>}
      <p className="zy-copy">{id==="wall-grid" ? "我把墙和地板上的刻线描了下来。每格边长约一米。沿着墙数到顶，再看脚下相邻的两条边……" :
        id === "clock" ? "十二点整，人羊宣布游戏开始。最迟到一点，必须交出选票。分针已经走了 " + state.minutesUsed + " 格。" : clue.observation}</p>
    </div>
  </Modal>;
}

function Ballot({ state, send, close, cast }: Omit<Play,"stage"> & { cast:()=>void }) {
  const target = LIAR_GAME.suspects.find(s => s.id === state.selectedVoteTarget);
  return <Modal title="谁一定说了谎？" kicker="白纸投票 · 只写一个名字" close={close} footer={<>
    <button className="zy-btn" onClick={close}>再想想</button>
    <button className="zy-btn zy-primary" disabled={!target} onClick={cast}>确认落笔</button>
  </>}>
    <div data-ch1-vote-panel className="zy-stack">
      <p className={styles.paper} key={target?.id}>{target?.name ?? "＿＿"}</p>
      <div className={styles.names}>
        {[...LIAR_GAME.suspects.slice(1), LIAR_GAME.suspects[0]].map(s => <button className="zy-btn"
          key={s.id} data-ballot-target-id={s.id} data-ch1-vote-target={s.id}
          aria-pressed={s.id === target?.id} onClick={() => send({ type:"SELECT_VOTE", targetId:s.id })}>{s.name}</button>)}
      </div>
      <p className="zy-muted">一票错，满桌皆输。投错可从落笔前重试。</p>
    </div>
  </Modal>;
}

const papers=["齐夏","乔家劲","甜甜","肖冉","赵海博","韩一墨","章晨泽","李尚武","林檎"];
const inkTime=[0,640,1280,1400,1520,1640,1760,1880,2000];

function Tally({stage,finish}:{stage:Stage;finish:()=>void}) {
  const {mixer}=stage;
  useEffect(()=>{
    const timers=[0,640,1280,1640,2000].map(delay=>window.setTimeout(()=>mixer.playSfx("evidence-swap"),delay));
    timers.push(window.setTimeout(()=>mixer.playSfx("revolver-click"),2640));
    timers.push(window.setTimeout(finish,3150));
    return ()=>timers.forEach(id=>window.clearTimeout(id));
  },[finish,mixer]);
  return <section className={styles.tally} aria-label="唱票" data-ch1-tally>
    <div className={styles.slips}>
      {papers.map((name,i)=><div key={name} style={{animationDelay:inkTime[i]+"ms"}}>
        <span style={{transform:"rotate("+((i*7)%9-4)+"deg)"}}>人羊</span><small>{name}</small>
      </div>)}
    </div>
    <button className="zy-btn" onClick={finish}>跳过唱票 <Icon name="begin" size={16}/></button>
  </section>;
}

function Outcome({ state, stage, retry }: { state: ChapterOneState; stage: Stage; retry: () => void }) {
  const won = state.status.kind === "complete";
  const timeout = state.status.kind === "death" && state.status.failureId === "timeout";
  return <section className={styles.outcome} data-ch1-outcome={won ? "success" : timeout ? "timeout" : "wrong-vote"}>
    <div className="zy-stack">
      <p className="zy-kicker">{won ? "第一场结束" : "制裁"}</p>
      <h2>{won ? "九张白纸，一个名字" : timeout ? "座钟指向一点" : "错误的一票"}</h2>
      <p className="zy-copy">{won ? "人羊。枪口抵住了他自己的心脏。枪声过后，桌边九人都还活着。" : timeout ?
        "座钟走完了六十格。还没等我交出选票，人羊就收走了白纸。" : "写下的名字经不起推敲。只要有一票错误，说谎者就能存活，其他人全部出局。"}</p>
      {timeout && state.errors.length > 0 && <p className="zy-error">{state.errors.map(e => e.message).join(" ")}</p>}
      <div className="zy-row">
        {stage.temporary && <SaveWarning stage={stage}/>}
        {won && !stage.temporary && <a className="zy-btn zy-primary" href={chapterPath(2, true, stage.trial)}>进入第二章：四面杀机</a>}
        {!won && <button className="zy-btn zy-primary" onClick={retry}>{timeout ? "回到抽牌前" : "回到投票前"}</button>}
        <Link href="/" className="zy-btn">主菜单</Link>
      </div>
    </div>
  </section>;
}

export function ChapterOneGame() {
  const stage = useStage("room-tension");
  const [state, dispatch] = useReducer(chapterOneReducer, undefined, initialChapterOneState);
  const [panel, open] = useState<Panel>(null);
  const [dealt, deal] = useState(false);
  const [tally, showTally] = useState(false);
  const [ready, setReady] = useState(false);
  const view = selectChapterOneView(state);
  const { progress } = view;
  useEffect(() => afterHydration(()=>{
    const storage = gameStorage();
    if (takeFreshRequest()) clearChapterOneSession(storage);
    const restored = loadChapterOneSession(storage);
    if (restored) dispatch({type:"RESTORE", state:restored});
    if (restored?.phase === "vote") open("vote");
    rememberChapter(storage,1);
    setReady(true);
  }), []);
  useEffect(() => {
    if (!ready) return;
    const storage = gameStorage();
    saveChapterOneSession(storage,state);
    if (state.status.kind === "complete") markChapterOneComplete(storage);
  }, [ready,state]);
  const { silence, mixer } = stage;
  useEffect(() => {
    if (state.status.kind === "death") {
      silence();
      mixer.playSfx("bell-collapse");
    }
  }, [mixer,silence,state.status.kind]);
  const finishTally = useCallback(()=>{
    showTally(false);
    mixer.playSfx("revolver-shot");
  },[mixer]);

  function cast() {
    silence();
    dispatch({type:"SUBMIT_VOTE"});
    if (state.selectedVoteTarget===CANONICAL_LIAR_TARGET) {
      if (preferStillness()) finishTally();
      else showTally(true);
    }
  }

  function close() { stage.silence(); open(null); }
  function ask(person: Person) {
    stage.silence();
    open({ person });
    stage.speak(voiceAssetFor(person,"testimony"));
  }
  function vote() {
    if (state.phase !== "vote") dispatch({type:"OPEN_VOTE"});
    open("vote");
  }
  const game = { state, stage, send:dispatch, close };
  const rules = () => open("rules");
  if (!ready) return <Loading/>;
  return <main className={"zy-game " + styles.game} data-chapter-one-screen={state.phase}>
    {!tally && <Hud id={1} stage={stage} help={rules}>
      {state.phase !== "identity" && <span className={styles.time} data-urgent={view.urgent} data-clock-minutes={state.minutesUsed}>
        <Icon name="clock" size={20}/><b>{view.clockLabel}</b><small>剩 {view.remainingMinutes} 分</small>
      </span>}
    </Hud>}
    {tally ? <Tally stage={stage} finish={finishTally}/> : state.status.kind !== "playing" ? <Outcome state={state} stage={stage} retry={() => {
      dispatch({type:"RETRY_CHECKPOINT"});
      deal(true);
      open(state.checkpoint === "vote" ? "vote" : null);
    }}/> : state.phase === "identity" ? <Prologue stage={stage} dealt={dealt || state.cardRevealed}
      deal={() => deal(true)} revealed={state.cardRevealed} reveal={() => {
        stage.mixer.playSfx("mask-flip"); dispatch({type:"REVEAL_IDENTITY"});
      }} enter={() => {
        stage.mixer.playSfx("shield-lock"); dispatch({type:"ENTER_ROOM"}); rules();
      }}/> :
    <section className={styles.table} data-ch1-table-scene>
      <div className={styles.room}>
        <Embers count={13}/>
        <div className={styles.mission}><Icon name="compass" size={21}/>
          {view.canVote ? "证据齐全，拿起白纸投票" : progress.observedRoomClues < 6 ?
            "调查现场　" + progress.observedRoomClues + " / 6" : progress.challengedStories < 9 ?
            "追问证词　" + progress.challengedStories + " / 9" : "核对草稿　" + progress.solvedDrafts + " / 4"}
        </div>
        {objects.map(o => {
          const recorded = state.observedClueIds.includes(o.id);
          return <button key={o.id} aria-label={roomClueById(o.id)?.label} className={styles.spot}
            data-room-clue-id={o.id} data-found={recorded} onClick={() => open({clue:o.id})}>
            <i><Icon name={recorded ? "check" : o.icon} size={18}/></i><span>{o.name}</span></button>;
        })}
        <span className={styles.clockHand} style={{ transform:"rotate(" + state.minutesUsed * 6 + "deg)" }}/>
      </div>
      <div className={styles.seats} aria-label="九个席位">
        {CHAPTER_ONE_STORY_IDS.map(id => {
          const checked = state.challengedStoryIds.includes(id);
          const saved = state.recordedStoryIds.includes(id);
          return <button data-seat-id={id} key={id} data-checked={checked} onClick={() => ask(id)}>
            <Portrait id={id}/><span>{storyById(id)?.name}</span>
            {saved && <i><Icon name={checked ? "check" : "quill"} size={14}/></i>}
          </button>;
        })}
      </div>
      <nav className={styles.tools} aria-label="桌面操作">
        <button onClick={rules}><Icon name="rules"/>规则</button>
        <button aria-label="放大现场" onClick={() => open("lens")}><Icon name="full"/>细看</button>
        <button onClick={() => open("notes")} data-evidence-id="room:identity" data-evidence-location="scene"><Icon name="note"/>手记</button>
        <button onClick={() => open("draft")} data-available={view.availableDraftIds.length > 0}>
          <Icon name="quill"/>草稿 <small>{progress.solvedDrafts}/4</small>
        </button>
        <button onClick={vote} disabled={!view.canVote}><Icon name={view.canVote ? "begin" : "lock"}/>白纸投票</button>
      </nav>
    </section>}
    {panel === "rules" && <Rules close={close}/>}
    {state.status.kind === "playing" && <>
      {panel === "lens" && <Lens title="面试房" src="/art/requiem/interrogation-v1.webp" close={close}/>}
      {panel === "notes" && <Notes {...game} ask={ask}/>}
      {panel === "draft" && <DraftDesk {...game} vote={vote}/>}
      {panel === "vote" && <Ballot {...game} cast={cast}/>}
      {typeof panel === "object" && panel && ("person" in panel ?
        <Witness key={panel.person} {...game} person={panel.person} ask={ask}/> : <Observation {...game} id={panel.clue}/>)}
    </>}
  </main>;
}

export default ChapterOneGame;
