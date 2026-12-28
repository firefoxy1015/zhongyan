"use client";

import { useRef, useState } from "react";
import { FindingList } from "../../game/Adventure";
import { Icon } from "../../game/Icon";
import { Modal, type Stage } from "../../game/Shell";
import { arrangementKey, usesPieces } from "../../lib/story-chapters/boards";
import { scrapFor } from "../../lib/story-chapters/scraps";
import { answerErrors } from "../../lib/story-chapters/engine";
import { storyChapterSpec } from "../../lib/story-chapters/canon";
import { findings, sceneDirection } from "../../lib/story-chapters/direction";
import type { StoryScene, StoryChapterAction, StoryChapterState } from "../../lib/story-chapters/types";
import { descriptions, movesFor, summary, type Move } from "./layout";
import { Workshop } from "./Workshop";
import { LastQuestions, Wager, Warehouse } from "./Stakes";
import styles from "./table.module.css";

type Props = {
  scene:StoryScene; state:StoryChapterState; stage:Stage;
  dispatch:(action:StoryChapterAction)=>void; close:()=>void;
};

function actionSound(id:string) {
  if (["split","pair","keep","mask-action"].includes(id)) return "stone-drop";
  if (["tickets","return-purse","dao","wager","bags","amu-payment","first-reward","ticket-account","reward-custody"].includes(id)) return "ledger-clink";
  if (id==="relay") return "headset-lock";
  if (["teams","location"].includes(id)) return "light-switch";
  if (["first-hit","second-hit"].includes(id)) return "shoe-hit";
  return "evidence-swap";
}

export function ActionTable({scene,state,stage,dispatch,close}:Props) {
  const puzzle=scene.puzzle!;
  const steps=movesFor(scene,puzzle);
  const plan=sceneDirection(scene);
  const filled=(step:Move)=>(!usesPieces(scene,step.id) || !!state.pieces[step.id]) && step.fields.every(f=>!!state.answers[f.id]);
  const conflicts=(step:Move)=>state.errors.filter(e=>step.fields.some(f=>f.id===e.fieldId));
  const wrong=steps.findIndex(step=>conflicts(step).length>0);
  const pending=steps.findIndex(step=>!filled(step));
  const [at,focus]=useState(()=>wrong!==-1 ? wrong : pending!==-1 ? pending : 0);
  const [showEvidence,view]=useState(false);
  const [history,remember]=useState<StoryChapterState[]>([]);
  const board=useRef<HTMLDivElement>(null);
  const step=steps[at];
  const error=conflicts(step);
  const cost=puzzle.errorCost;
  const limit=storyChapterSpec(state.chapterId).pressureLimit;
  const left=puzzle.attemptLimit ? puzzle.attemptLimit - (state.puzzleAttempts[puzzle.id] ?? puzzle.initialAttemptsUsed ?? 0) : null;
  const caution=[
    "压力 "+state.pressure+"/"+limit,
    cost ? state.pressure+cost>=limit ? "再错即死" : "判断失误 +"+cost : "不增加压力",
    left!==null ? "剩 "+left+" 次机会" : "",
    puzzle.fatalRules?.length ? "有致命选择" : "",
  ].filter(Boolean).join("　·　");
  const ready=pending<0 && wrong<0;
  const last=at===steps.length-1;
  const next=steps.findIndex((s,i)=>i>at && (!filled(s) || conflicts(s).length));
  const repeat=!!state.lastRejection && arrangementKey(state)===state.lastRejection;
  const confirm=ready && (last || steps.length===1 || !!state.lastRejection);
  const disabled=!filled(step) || !!error.length || (confirm && repeat);
  const target=next>=0 ? next : !last ? at+1 : wrong>=0 ? wrong : pending;
  const following=steps[target];
  const hasPieces=state.pieces[step.id]!==undefined;

  function scrollUp() {
    const viewport=board.current?.closest(".zy-modal-content");
    viewport?.scrollTo({top:0});
  }
  function select(index:number) {
    if (index<0) return;
    focus(index);
    view(false);
    scrollUp();
  }
  function change(action:StoryChapterAction) {
    remember(h=>[...h.slice(-24),state]);
    if (step.id==="method" && action.type==="MOVE_PIECE" && action.raw) {
      const lastAction=action.raw.split(",").at(-1);
      stage.mixer.playSfx(lastAction==="dark" ? "light-switch" : lastAction==="scatter" ? "wood-impact" :
        lastAction==="cans" ? "ledger-clink" : "evidence-swap");
    } else if (step.id!=="answers" || (action.type==="MOVE_PIECE" && action.raw.length>1)) {
      stage.mixer.playSfx(actionSound(step.id));
    }
    dispatch(action);
  }
  function choose(value:string) {
    if (state.answers[step.id]===value) return;
    change({type:"SET_FIELD",fieldId:step.id,value});
  }
  function arrange(raw:string) {
    if (state.pieces[step.id]===raw) return;
    if (!raw) stage.silence();
    change({type:"MOVE_PIECE",key:step.id,raw});
  }
  function undo() {
    const before=history.at(-1);
    if (!before) return;
    const index=steps.findIndex(s=>s.fields.some(f=>before.answers[f.id]!==state.answers[f.id]) || before.pieces[s.id]!==state.pieces[s.id]);
    stage.silence();
    dispatch({type:"RESTORE",state:before});
    remember(h=>h.slice(0,-1));
    select(index);
  }
  function commit() {
    if (disabled) return;
    if (!confirm) { select(target); return; }
    // Undo never crosses the point where pressure, a wager or a life is spent.
    remember([]);
    const errors=answerErrors(state,scene);
    dispatch({type:"SUBMIT_PUZZLE"});
    const miss=steps.findIndex(s=>s.fields.some(f=>errors.some(e=>e.fieldId===f.id)));
    if (miss!==-1) {
      stage.mixer.playSfx("wood-impact");
      select(miss);
    }
  }
  return <Modal title={plan.verb} kicker={caution} close={close} size="large" extraClass={styles.table}
    footer={<>
      <button type="button" onClick={undo} className="zy-icon" aria-label="撤销一步" disabled={history.length===0}><Icon name="rewind"/></button>
      <button type="button" className={styles.clear} disabled={!filled(step) && !hasPieces}
        onClick={()=>hasPieces ? arrange("") : choose("")}>重摆</button>
      <button className="zy-btn zy-primary" data-confirm={confirm} onClick={commit} disabled={disabled}>
        {error.length || (repeat && confirm) ? "请先调整" : confirm ? step.id==="answers" ? "临走再问一句" : step.id==="wager" && state.answers.wager==="life" ? "押上性命" : "确认行动" : following ? "下一步" : "尚未完成"}
        <Icon name={confirm ? "check" : "begin"} size={17}/>
      </button>
    </>}>
    <div ref={board} data-workbench={scene.id} className={styles.wrap}>
      <div className={styles.main}>
        <div className={styles.caption}>
          {steps.length===1 ? <b>{step.label}</b> :
            <nav className={styles.steps} aria-label="行动顺序">
              {steps.map((s,i)=><button key={s.id} data-step={s.id} type="button" aria-current={at===i ? "step" : undefined}
                data-wrong={!!conflicts(s).length} disabled={pending!==-1 && i>pending && !filled(s)} onClick={()=>select(i)}>
                <i>{conflicts(s).length ? "!" : filled(s) ? "✓" : i+1}</i>{s.label}
              </button>)}
            </nav>}
          <button className={styles.evidence} type="button" onClick={()=>{view(!showEvidence);scrollUp();}} aria-expanded={showEvidence}>
            <Icon name="note" size={16}/>{showEvidence ? "合上" : "线索"}
          </button>
        </div>
        {showEvidence && <div className={styles.drawer}><FindingList points={findings(scene)}/></div>}
        <div role="alert" aria-live="assertive">
          {error.map(e=><p className="zy-error" key={e.fieldId}>{e.message}</p>)}
        </div>
        <p className={styles.explain}>{scrapFor(step.id) ? "划掉手记里站不住脚的句子。再点一次可以恢复原句。" : descriptions[step.id] ?? plan.opening}</p>
        <div className={styles.board} key={step.id} data-move={step.id}>
          {step.id==="method" ? <Warehouse raw={state.pieces.method ?? ""} move={arrange}/> :
            step.id==="answers" ? <LastQuestions stage={stage} raw={state.pieces.answers ?? ""} move={arrange}/> :
            step.id==="wager" ? <Wager value={state.answers.wager} choose={choose} dao={state.daoLedger.qixiaParty}
              target={summary(steps.find(s=>s.id==="location")!,state) || "尚未选定"}/> :
            <Workshop state={state} scene={scene} move={step} choose={choose} arrange={arrange} image={plan.image}/>}

        </div>
        <p className="zy-muted">{error.length || (repeat && confirm) ? "调整有疑点的步骤。其他摆放保留，不会重复扣分。" :
          filled(step) ? (confirm ? "确认后执行。现在仍可调整。" : "已放好，可以继续。") : "可以试几种做法，确认前不消耗机会。"}</p>
      </div>
      <aside className={styles.notebook}>
        <p className="zy-kicker">手边的线索</p>
        <FindingList points={findings(scene)}/>
        {steps.length>1 && <div className={styles.notes}>
          {steps.map((s,i)=><button type="button" key={s.id} data-wrong={!!conflicts(s).length} disabled={!filled(s)}
            onClick={()=>select(i)}><small>{s.label}</small><span>{summary(s,state) || "—"}</span></button>)}
        </div>}
      </aside>
    </div>
  </Modal>;
}
