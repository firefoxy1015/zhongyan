import { useEffect, useRef, useState, type Dispatch, type PointerEvent } from "react";
import Image from "next/image";
import { texture } from "../../game/art";
import { STORY_PORTRAITS } from "../../lib/story-chapters/canon";
import { Icon } from "../../game/Icon";
import { Modal, type Stage } from "../../game/Shell";
import { CHAPTER_ONE_DRAFT_SPECS, CHAPTER_ONE_EVIDENCE_CARDS, chapterOneDraftSpec, storyById } from "../../lib/chapter-one/canon";
import { chapterOneDraftFingerprint, chapterOneDraftIsAvailable } from "../../lib/chapter-one/engine";
import { selectDraftErrors, selectRemainingMinutes } from "../../lib/chapter-one/selectors";
import type { ChapterOneAction, ChapterOneDraftItemId as Item, ChapterOneDraftSlotSpec as Slot, ChapterOneState } from "../../lib/chapter-one/types";
import type { DeductionPuzzleId as Page } from "../../lib/deduction-game";
import { SketchNote } from "./RoomSketch";
import styles from "./chapter-one.module.css";
import paper from "./desk.module.css";

const pages = Object.values(CHAPTER_ONE_DRAFT_SPECS);
const labels = Object.fromEntries([
  ...CHAPTER_ONE_EVIDENCE_CARDS.map(card => [card.id, card.label]),
  ...pages.flatMap(page => page.slots.flatMap(slot => (slot.options ?? []).map(option => [option.id, option.label]))),
]);
const pageTitles: Record<Page, string> = {
  "case-thread": "四个人，一桩案子？",
  "air-ledger": "密闭房间里的空气账",
  "last-moment": "他们最后看到了什么？",
  "rule-reversal": "规则的边界",
};
const questions: Record<Page, string> = {
  "case-thread": "把四笔钱的来历放到人像下，再对照律师和警察手里的案件进度。",
  "air-ledger": "假设房间完全密封。从沉睡开始算到游戏截止，空气够用吗？每项用量以小时计。",
  "last-moment": "还原每个人到这里之前的最后一幕。把九份证词摆在一起，看看他们都没说什么。",
  "rule-reversal": "找出两处关键原话。在人羊给出的范围内，谁一定说过谎？",
};
const kinds: Record<Page, string> = {
  "case-thread": "案件", "air-ledger": "观察", "last-moment": "证词", "rule-reversal": "规则",
};
const shortLabels: Record<string,string> = {
  "case-trial": "律师的进度", "case-stakeout": "警察的进度", "subject": "涉及人数",
  "clock-source": "时间依据", "exclusive-rule": "判定依据", "host-story": "另一段话",
  "rate":"每人每小时", "without-host":"不计人羊", "people":"总人数", "hours":"时长",
};

type Grid = { slots:readonly Slot[]; render:(s:Slot)=>React.ReactNode; placements:Record<string,Item> };

function AirFigures({ slots,render, placements }: Grid) {
  const fields=Object.fromEntries(slots.map(s=>[s.id,s]));
  function multiply(...ids: string[]) {
    if (ids.some(id => !placements[id])) return "—";
    return Number(ids.reduce((n, id) => n * Number(labels[placements[id]]), 1).toFixed(3)) + " m³";
  }
  return <div className={paper.air}>
    <div className={paper.facts}>{slots.slice(0,4).map(render)}</div>
    <div className={paper.line}><b>容积</b>{render(fields.length)}×{render(fields.width)}×{render(fields.height)}
      <output>{multiply("length","width","height")}</output></div>
    <div className={paper.line}><b>耗气</b>{render(fields.people)}×{render(fields.hours)}×{render(fields.rate)}
      <output>{multiply("people","hours","rate")}</output></div>
    <div className={paper.line}><b>复算</b>{render(fields["without-host"])}×
      <span>{labels[placements.hours] ?? "时长"}</span>×<span>{labels[placements.rate] ?? "耗气率"}</span>
      <output>{multiply("without-host","hours","rate")}</output></div>
    {render(fields["air-verdict"])}
  </div>;
}

function Arrangement({page,slots,render,placements}:Grid & {page:Page}) {
  switch (page) {
    case "air-ledger":return <><SketchNote/><AirFigures slots={slots} render={render} placements={placements}/></>;
    case "case-thread":return <div className={paper.caseBoard}>
      <div className={paper.caseFiles}>{slots.slice(0,4).map(render)}</div>
      <div className={paper.tie}>
        <svg viewBox="0 0 400 30" preserveAspectRatio="none" aria-hidden="true">
          <path d="M50 0V13H350V0 M150 0V13 M250 0V13 M100 13V30 M300 13V30"/>
        </svg>
        {slots.slice(4,6).map(render)}
        <svg viewBox="0 0 400 30" preserveAspectRatio="none" aria-hidden="true">
          <path d="M100 0V14H300V0 M200 14V30"/>
        </svg>
      </div>
      {render(slots[6])}
    </div>;
    case "last-moment":return <div className={paper.memories}>
      <div className={paper.gallery}>{slots.slice(0,9).map(render)}</div>
      <div className={paper.facts}>{slots.slice(9).map(render)}</div>
    </div>;
    case "rule-reversal":return <div className={paper.reverse}>
      <div className={paper.speaker}><Image unoptimized src={texture(STORY_PORTRAITS["human-sheep"],true)} alt="人羊" width={96} height={144}/>
        <div>{slots.slice(0,2).map(render)}</div>
      </div>
      <div className={paper.tie}>{slots.slice(2).map(render)}</div>
    </div>;
  }
}

function missingFacts(state: ChapterOneState, page: Page) {
  const spec = chapterOneDraftSpec(page);
  const needed = spec.requiredEvidenceIds.filter(id => !state.unlockedEvidenceIds.includes(id));
  const names = CHAPTER_ONE_EVIDENCE_CARDS.filter(c => needed.includes(c.id)).map(card =>
    card.storyId && card.storyId !== "renyang" ? storyById(card.storyId)?.name : card.label);
  if (spec.requiredSolvedPuzzleIds.length) return "先完成" + spec.requiredSolvedPuzzleIds.filter(id => !state.solvedPuzzleIds.includes(id)).map(id => chapterOneDraftSpec(id).tab).join("、") + "。";
  const where = page === "air-ledger" ? "观察" : page === "last-moment" ? "追问" : "记录证词";
  return "还需要" + where + "：" + [...new Set(names)].join("、") + "。";
}

type Drag = { pointer: number; x: number; y: number; id: Item; moved: boolean };
type Props = { state: ChapterOneState; stage: Stage; send: Dispatch<ChapterOneAction>; close: () => void; vote: () => void };

export function DraftDesk({ state, stage, send, close, vote }: Props) {
  const [page, turn] = useState<Page>(() => pages.find(p=>selectDraftErrors(state,p.id).length>0)?.id
      ?? pages.find(p => !state.solvedPuzzleIds.includes(p.id) && chapterOneDraftIsAvailable(state,p.id))?.id
      ?? pages.find(p => !state.solvedPuzzleIds.includes(p.id))?.id ?? "rule-reversal");
  const [point, setPoint] = useState<string | null>(null);
  const [all, showAll] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const [preview, setPreview] = useState<Drag | null>(null);
  const drag = useRef<Drag | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const spec = chapterOneDraftSpec(page);
  const solved = state.solvedPuzzleIds.includes(page);
  const available = chapterOneDraftIsAvailable(state, page);
  const draft = state.drafts[page];
  const placed = draft.placements;
  const errors = selectDraftErrors(state, page);
  const repeated = draft.failedFingerprints.includes(chapterOneDraftFingerprint(state, page));
  const missing = spec.slots.filter(slot => !placed[slot.id]);
  const active = spec.slots.find(slot => slot.id === point) ?? spec.slots.find(slot => errors.some(err => err.fieldId === slot.id)) ?? missing[0] ?? spec.slots[0];
  const fixed = state.solvedPuzzleIds.flatMap(id => Object.values(state.drafts[id].placements));
  const options = active.kind === "tile" ? active.options ?? [] : CHAPTER_ONE_EVIDENCE_CARDS
    .filter(c => state.unlockedEvidenceIds.includes(c.id) && !fixed.includes(c.id) && (all || c.kind === kinds[page]))
    .sort((a,b) => a.label.localeCompare(b.label,"zh-CN"));
  const remaining = selectRemainingMinutes(state);
  const correction = errors.find(err=>err.fieldId===active.id);
  const optionSet = active.kind==="tile" ? active.id : "evidence";

  useEffect(() => {
    const box = board.current;
    if (!box) return;
    if (solved || !available || (!errors.length && !point && !Object.keys(placed).length)) { box.scrollTop = 0; return; }
    const target = box.querySelector<HTMLButtonElement>('[aria-current="true"]');
    if (!target) return;
    const bounds = box.getBoundingClientRect();
    const area = target.getBoundingClientRect();
    if (area.top < bounds.top || area.bottom > bounds.bottom) target.scrollIntoView({ block: "center" });
  }, [active.id, available, page, solved, errors.length,point,placed]);
  useEffect(() => {
    const cards = rail.current;
    if (!cards) return;
    cards.scrollTop = 0;
    const observer = new ResizeObserver(() => setOverflow(cards.scrollHeight > cards.clientHeight + 2));
    observer.observe(cards);
    for (const item of cards.children) observer.observe(item);
    return () => observer.disconnect();
  }, [optionSet, correction?.fieldId, page, all, solved, available, options.length]);
  function selectPage(id: Page) {
    setPoint(null);
    showAll(false);
    turn(id);
    stage.mixer.playSfx("evidence-swap");
    if (board.current) board.current.scrollTop = 0;
  }
  function put(itemId: Item, slotId: string) {
    const target = spec.slots.find(slot => slot.id === slotId);
    if (!target || (target.kind === "tile" ? !target.options?.some(o => o.id === itemId) : itemId.startsWith("tile:"))) return;
    send({ type: "PLACE_DRAFT_ITEM", puzzleId: page, slotId, itemId });
    stage.mixer.playSfx("stone-drop");
    setPoint(null);
  }
  function onPointerDown(event: PointerEvent<HTMLButtonElement>, id: Item) {
    if (!event.isPrimary || event.button !== 0 || event.pointerType === "touch") return;
    drag.current = { id, pointer: event.pointerId, x:event.clientX, y:event.clientY, moved:false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId) return;
    if (!d.moved && Math.hypot(d.x - event.clientX, d.y - event.clientY) < 6) return;
    d.moved = true;
    setPreview({ ...d, x:event.clientX, y:event.clientY });
  }
  function onPointerUp(event: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId || !d.moved) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-draft-slot-id]");
    if (target?.dataset.draftSlotId) put(d.id, target.dataset.draftSlotId);
    setPreview(null);
  }
  function cancel() { drag.current = null; setPreview(null); }
  function render(slot:Slot) {
    const item=placed[slot.id];
    const err=errors.some(e=>e.fieldId===slot.id);
    const person=slot.id.startsWith("terminal:") ? slot.id.slice(9) : slot.id.endsWith("-money") ? slot.id.split("-")[0] : "";
    const source=page==="rule-reversal" && CHAPTER_ONE_EVIDENCE_CARDS.find(c=>c.id===item);
    const name=shortLabels[slot.id] ?? slot.label;
    return <button key={slot.id} data-draft-slot-id={slot.id} className={styles.slot} disabled={solved}
      aria-current={!solved && active.id === slot.id} data-invalid={err} onClick={() => setPoint(slot.id)}>
      {person && <Image className={paper.photo} alt="" src={texture(STORY_PORTRAITS[person],true)} width={90} height={135} unoptimized/>}
      <small>{name}</small>
      <span key={item ?? "empty"} data-evidence-location="draft" data-evidence-id={item}>
        {source ? "“"+source.text+"”" : item ? labels[item] : "＋"}
      </span>
      {err && <em aria-label="不符">!</em>}
    </button>;
  }
  const next = pages.find(entry => !state.solvedPuzzleIds.includes(entry.id));
  return <Modal title={pageTitles[page]} kicker={"齐夏的草稿　/　剩余 " + remaining + " 分钟"} close={close} size="full" extraClass={styles.desk}
    footer={<>
      {!available ? <button className="zy-btn" onClick={close}>回到现场</button> : solved ?
        page === "rule-reversal" ? <button className="zy-btn zy-primary" onClick={vote}>合上草稿，拿起白纸</button> :
        <button className="zy-btn zy-primary" onClick={() => selectPage(next?.id ?? "rule-reversal")}>翻到{next?.tab ?? "纸背"}</button> :
        <>
          <p className={errors.length ? "zy-error" : "zy-muted"} role="status">{errors.length ?
            "检查：" + errors.map(e => shortLabels[e.fieldId] ?? spec.slots.find(s => s.id === e.fieldId)?.label).join("、") +
              (repeated ? "。相同摆法不再扣时。" : "。") :
            missing.length ? "还有 " + missing.length + " 处待放置" : repeated ? "已试过，不再扣时" : remaining <= 4 ? "这次出错将超时" : "新错误摆法消耗 4 分钟"}</p>
          <button className="zy-btn zy-primary" disabled={missing.length > 0} onClick={() => {
            setPoint(null);
            send({ type:"SUBMIT_DRAFT", puzzleId:page });
          }}>验证推演</button>
        </>}
    </>}>
    <div className={styles.pages}>
      {pages.map(p => <button key={p.id} aria-pressed={page === p.id} data-ch1-draft-tab={p.id} onClick={() => selectPage(p.id)}>
        {state.solvedPuzzleIds.includes(p.id) ? <Icon name="check" size={14}/> : !chapterOneDraftIsAvailable(state,p.id) && <Icon name="lock" size={14}/>}
        {p.tab}
      </button>)}
    </div>
    <div className={styles.workspace} data-draft-id={page} data-solved={solved || !available}>
      <div className={styles.board} ref={board} tabIndex={0} aria-label="草稿上的推演">
        {!available ? <div className={styles.blocked}><Icon name="lock" size={34}/><p>{missingFacts(state,page)}</p></div> :
        <>
          <p className="zy-copy">{solved ? spec.success : questions[page]}</p>
          <Arrangement page={page} slots={spec.slots} render={render} placements={placed}/>
        </>}
      </div>
      {available && !solved && <aside className={styles.supply}>
        <div className={styles.pickFor}>
          <b>{shortLabels[active.id] ?? active.label}</b>
          {overflow && <button className={paper.fan} type="button" aria-label="翻看更多手牌" onClick={()=>{
            const cards=rail.current;
            if (!cards) return;
            const next=Array.from(cards.querySelectorAll("button")).find(b=>b.getBoundingClientRect().bottom>cards.getBoundingClientRect().bottom+2
              && b.getBoundingClientRect().top>cards.getBoundingClientRect().top+4);
            if(next) cards.scrollBy({top:next.getBoundingClientRect().top-cards.getBoundingClientRect().top});
            else if (cards.scrollTop+cards.clientHeight<cards.scrollHeight-2) cards.scrollBy({top:cards.clientHeight*.8});
            else cards.scrollTop=0;
          }}>翻牌 ↓</button>}
          {placed[active.id] && <button onClick={() => {
            setPoint(active.id);
            send({type:"REMOVE_DRAFT_ITEM", puzzleId:page, slotId:active.id});
          }}>取回</button>}
          {active.kind === "evidence" && <button onClick={() => showAll(!all)}>{all ? "按类" : "全部"}</button>}
        </div>
        <p className="zy-muted">点选空位，再点手牌放入。已放入的牌可移动。</p>
        <div className={styles.hand} ref={rail} aria-label="证物手牌" data-wide={page==="air-ledger" && active.kind==="evidence"}>
          {correction && <p className={paper.hint} role="alert" data-draft-hint>{correction.message}</p>}
          {options.map(o => {
            const slot = spec.slots.find(s => placed[s.id] === o.id);
            const source = CHAPTER_ONE_EVIDENCE_CARDS.find(c => c.id === o.id);
            return <button key={o.id} data-draft-item-id={o.id} data-evidence-location="tray" data-evidence-id={o.id}
              aria-pressed={placed[active.id] === o.id} onPointerDown={event => onPointerDown(event,o.id)}
              onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={cancel}
              onClick={event => {
                if (!drag.current?.moved || event.detail === 0) put(o.id, active.id);
                cancel();
              }}>
              <strong>{o.label}</strong>
              {slot && <small>在 {shortLabels[slot.id] ?? slot.label}</small>}
              {source && (page === "air-ledger" || page === "rule-reversal") && <span>{source.text}</span>}
            </button>;
          })}
        </div>
      </aside>}
      {preview && <div className={styles.dragging} style={{ left:preview.x, top:preview.y }}>{labels[preview.id]}</div>}
    </div>
  </Modal>;
}
