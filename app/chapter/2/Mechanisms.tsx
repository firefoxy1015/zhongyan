import { useState, type CSSProperties } from "react";
import { Icon } from "../../game/Icon";
import { CHARACTER_NAMES, HOMETOWN_FACTS, PLACE_LABELS, QUESTION_TOKEN_LABELS, WEDGE_IDS, WEDGE_SLOT_IDS } from "../../lib/chapter-two/canon";
import type { CharacterId, ChapterTwoAction, ChapterTwoState, PlaceId, QuestionTokenId, RescueActionId, SkyDeathAnswer, WedgeOrientation } from "../../lib/chapter-two/types";
import styles from "./chapter-two.module.css";

type Puzzle = { state: ChapterTwoState; send: (action:ChapterTwoAction) => void };
const geography: Record<PlaceId,[number,number]> = {
  "inner-mongolia":[52,10], ningxia:[27,28], shandong:[84,28], sichuan:[26,54],
  shaanxi:[50,56], jiangsu:[81,56], yunnan:[11,82], guangxi:[50,86], guangdong:[81,86],
};
const places = Object.keys(geography) as PlaceId[];
const colors = ["#ffbf5c","#a4d6cc","#ff7c62"];
function path(ids: PlaceId[]) {
  const pts = ids.map(id => geography[id]);
  if (pts.length === 4) {
    const cx = pts.reduce((n,[x]) => n+x,0)/4, cy = pts.reduce((n,[,y]) => n+y,0)/4;
    pts.sort(([x,y],[a,b])=>Math.atan2(y-cy,x-cx)-Math.atan2(b-cy,a-cx));
    pts.push(pts[0]);
  } else pts.sort((a,b) => Math.abs(a[1]-b[1]) < 5 ? a[0]-b[0] : a[1]-b[1]);
  return pts.map(p => p.join(",")).join(" ");
}
function Hometowns({ state, send }: Puzzle) {
  const { placements, strokes } = state.hometown;
  const pending = HOMETOWN_FACTS.filter(f => !placements[f.characterId]);
  const [selected, select] = useState<CharacterId | null>(null);
  const [drawing, draw] = useState<0 | 1 | 2 | null>(() => pending.length ? null : 0);
  const current = selected ?? pending[0]?.characterId ?? "qixia";
  const line = drawing === null ? [] : strokes[drawing];
  const count = strokes.flat().length;
  const ready = !pending.length && new Set(strokes.flat()).size === 9 && count === 9 && strokes.every(s => s.length >= 2);
  function touch(placeId: PlaceId) {
    if (drawing === null) {
      const other = HOMETOWN_FACTS.find(f => placements[f.characterId] === placeId && f.characterId !== current);
      const old = placements[current];
      if (other && !old) { select(other.characterId); return; }
      if (other && old) send({ type:"PLACE_HOMETOWN", characterId:other.characterId, placeId:old });
      send({ type:"PLACE_HOMETOWN", characterId:current, placeId });
      select(null);
      if (pending.length === 1 && pending[0].characterId === current) draw(0);
      return;
    }
    for (const i of [0,1,2] as const) {
      if (i !== drawing && strokes[i].includes(placeId)) send({ type:"SET_MAP_STROKE", strokeIndex:i, placeIds:strokes[i].filter(p => p !== placeId) });
    }
    send({ type:"SET_MAP_STROKE", strokeIndex:drawing, placeIds:line.includes(placeId) ? line.filter(p => p !== placeId) : [...line,placeId] });
  }
  return <div className={styles.mapDesk}>
    <div className={styles.map}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M1 42 7 16 34 16 55 2 80 14 97 16 92 42 96 65 82 98 40 95 28 86 22 98 1 92 5 62Z" fill="#b3956321" stroke="#d8b78155" strokeWidth=".4"/>
        {strokes.map((s,i) => <polyline key={i} points={path(s)} fill="none" stroke={colors[i]} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>)}
      </svg>
      {places.map(id => {
        const holder = HOMETOWN_FACTS.find(f => placements[f.characterId] === id)?.characterId;
        const group = strokes.findIndex(s => s.includes(id));
        const [x,y] = geography[id];
        return <button key={id} data-place-id={id} style={{ left:x+"%", top:y+"%", "--ink":colors[group] } as CSSProperties}
          data-linked={group >= 0} onClick={() => touch(id)}>
          {PLACE_LABELS[id]}{drawing === null && holder && <small>{CHARACTER_NAMES[holder]}</small>}
        </button>;
      })}
    </div>
    <div className="zy-stack">
      <div className={styles.mapTabs}>
        <button aria-pressed={drawing === null} onClick={() => draw(null)}>落点</button>
        {([0,1,2] as const).map(i => <button key={i} data-stroke={i} disabled={!!pending.length} style={{ color:colors[i] }}
          aria-pressed={drawing === i} onClick={() => draw(i)}>第{"一二三"[i]}笔</button>)}
      </div>
      {drawing === null ? <>
        <p className="zy-copy">{CHARACTER_NAMES[current]}：“{HOMETOWN_FACTS.find(f => f.characterId === current)?.wording}”</p>
        <p className="zy-muted">点图上的地名，自动轮到下一位。选中已放好的人，再点另一个人所在的地点可交换位置。</p>
        <div className={styles.people}>{HOMETOWN_FACTS.map(f => <button key={f.characterId} type="button"
          aria-pressed={current === f.characterId} data-invalid={state.errors.some(e => e.fieldId === "place:" + f.characterId)}
          onClick={() => select(f.characterId)}>{CHARACTER_NAMES[f.characterId]}{placements[f.characterId] && <Icon name="check" size={13}/>}</button>)}</div>
      </> : <>
        <p className="zy-copy">九个点分三组，连成一个表示方向的字。分别连接两点、三点、四点，四点自动围拢。</p>
        <p className="zy-muted">先选笔画，再点地图；重复点可撤回，换笔后可把点移入新的一组。</p>
        <p style={{ color:colors[drawing] }}>已连 {count}/9　当前：{line.map(id => PLACE_LABELS[id]).join(" · ") || "等待落笔"}</p>
        <button className="zy-btn" onClick={() => send({type:"SET_MAP_STROKE",strokeIndex:drawing,placeIds:[]})}>擦去这一笔</button>
      </>}
      <div className="zy-row">{(["left","right"] as const).map(d =>
        <button key={d} className="zy-btn zy-primary" data-turn={d} disabled={!ready || state.errors.some(e => e.fieldId !== "direction" || d===state.hometown.direction)}
          onClick={() => send({type:"SUBMIT_HOMETOWN",direction:d})}>{d === "left" ? "向左转" : "向右转"}</button>)}</div>
    </div>
  </div>;
}

const directions: WedgeOrientation[] = ["tip-out", "vertical", "tip-in"];
const names: Record<WedgeOrientation,string> = { "tip-in":"尖朝内", "tip-out":"尖朝外", "vertical":"直立" };
function Shield({ state, send }: Puzzle) {
  const { placements, orientations, discardedIds } = state.shield;
  const spare = discardedIds.includes("large-decoy");
  const small = WEDGE_IDS.slice(0,9);
  const n = small.filter(id => placements[id]).length;
  function turn(index:number) {
    const wedgeId = small[index];
    const old = orientations[wedgeId];
    if (!placements[wedgeId] || placements[wedgeId] !== WEDGE_SLOT_IDS[index]) send({ type:"PLACE_WEDGE",wedgeId,slotId:WEDGE_SLOT_IDS[index] });
    const orientation = old ? directions[(directions.indexOf(old)+1)%3] : directions[index%3];
    send({ type:"ROTATE_WEDGE",wedgeId,orientation });
  }
  return <div className={styles.mapDesk}>
    <div className={styles.shield} aria-label="九块桌板">
      {small.map((id,i) => {
        const facing = orientations[id];
        const angle = (i * 40 - 90) * Math.PI/180;
        return <button key={id} data-wedge-id={id} data-orientation={facing} aria-label={"桌板" + (i+1) + " · " + (facing ? names[facing] : "未架起")}
          onClick={() => turn(i)} style={{ left:(50+Math.cos(angle)*36)+"%", top:(50+Math.sin(angle)*36)+"%", "--turn":i*40+"deg" } as CSSProperties}>
          <i/><b>{i+1}</b>
        </button>;
      })}
      <span>{n} / 9</span>
    </div>
    <div className="zy-stack">
      <p className="zy-copy">鱼叉将从四壁和头顶射来。春笋为什么不怕雨打？</p>
      <p className="zy-muted">俯看桌面。点一次架起桌板，再点转向。金色是木板，灰色是还没动过的板位。</p>
      <div className={styles.boardStatus}>{small.map((id,i) => <button key={id} onClick={() => turn(i)}>{i+1}　{orientations[id] ? names[orientations[id]] : "待架"}</button>)}</div>
      <button className="zy-btn" data-discard="large-decoy" disabled={spare} onClick={() => send({ type:"DISCARD_WEDGE",wedgeId:"large-decoy" })}>
        {spare ? "大板已放下" : "放下手里的大板"}</button>
      <button className="zy-btn zy-primary" disabled={n !== 9 || !!state.errors.length} onClick={() => send({type:"SUBMIT_SHIELD"})}>合力举盾</button>
    </div>
  </div>;
}

const actions: [RescueActionId,string][] = [
  ["li-cut-rope","让李尚武割绳"], ["pull-han-harpoon","拔出韩一墨肩头的鱼叉"],
  ["knot-opposing-ropes","系上两根相反的回收绳"], ["hold-retracting-rope","徒手拽住回收绳"],
  ["qiao-brace-han","让乔家劲撑住韩一墨"], ["lin-release-knot","让林檎解开绳结"],
];
function Rescue({ state, send }: Puzzle) {
  const step = state.rescue.step;
  return <div className="zy-stack">
    <div className={styles.ropes} data-step={step}>
      <i style={{ width: 25 + 14*state.dangerTicks + "%" }}/><b>{["倒钩卡在肩头","两绳相持","绳结已松","绳索已断"][step]}</b>
    </div>
    <p className="zy-copy">墙洞里传来绞盘声。刀刃不够，绳子正把韩一墨拖向墙壁。你能调动谁、用上什么？</p>
    <div className={styles.rescue}>
      {actions.map(([id,name]) => <button data-rescue={id} className="zy-btn" key={id} disabled={state.rescue.completedActionIds.includes(id) || state.errors.some(e=>e.fieldId===id)}
        onClick={() => send({type:"APPLY_RESCUE_ACTION",actionId:id})}>{name}</button>)}
    </div>
    <ol className={styles.chain}>{state.rescue.completedActionIds.map((id,i) => <li key={id}>{i+1}　{actions.find(a => a[0] === id)?.[1]}</li>)}</ol>
  </div>;
}

const sky: [keyof SkyDeathAnswer,string,[string,string][]][] = [
  ["gameType","鱼叉尾端的字",[["trust-human-sheep","照字面行动"],["sheep-can-lie","当作诱导"]]],
  ["position","九人站位",[["under-holes","每人占一个孔下"],["wall","贴紧四壁"]]],
  ["boardUse","方板用途",[["shield","护住身体"],["ceiling-anchor","悬挂支点"],["floor-cover","铺在脚下"]]],
  ["insertion","送入窄孔",[["flat","平推"],["vertical-then-horizontal","竖进横放"]]],
];
function Sky({ state, send }: Puzzle) {
  const answer = state.skyDeath;
  const [focus, choose] = useState<keyof SkyDeathAnswer | null>(null);
  const current = focus ?? sky.find(([k]) => !answer[k])?.[0] ?? "insertion";
  return <div className={styles.mapDesk}>
    <div className={styles.ceiling} data-position={answer.position} data-use={answer.boardUse} data-angle={answer.insertion}>
      {Array.from({length:9},(_,i) => <div key={i}><b/><span>{i+1}</span></div>)}
    </div>
    <div className="zy-stack">
      <p className="zy-muted">点一行调整方案。图中黑缝是孔洞，数字是九人的位置，金色是方板。</p>
      {sky.map(([field,label,options]) => <div key={field} className={styles.skyField} data-open={current === field}>
        <button data-invalid={state.errors.some(e=>e.fieldId===field)} onClick={() => choose(field)}>{label}<b>{options.find(o=>o[0]===answer[field])?.[1] ?? "待定"}</b></button>
        {current === field && <div className="zy-row">
          {options.map(([value,text]) => <button key={value} className="zy-btn" data-sky-field={field} data-value={value}
            aria-pressed={answer[field] === value} onClick={() => {send({type:"SET_SKY_FIELD",field,value}); choose(null);}}>{text}</button>)}
        </div>}
      </div>)}
      <button className="zy-btn zy-primary" disabled={!!state.errors.length || sky.some(([k]) => !answer[k])} onClick={() => send({type:"SUBMIT_SKY_DEATH"})}>照此站位</button>
    </div>
  </div>;
}

const words: QuestionTokenId[] = ["your-answer","will-you-pull","if","can-you-save-us","is-yes","same-as-this","my-next-question","will-you-not-pull"];
function Question({ state, send }: Puzzle) {
  const tokens = state.yesNo.tokenIds;
  return <div className="zy-stack">
    <p className="zy-copy">人蛇不说假话，只回答“是”或“否”。肖冉已经用了一问。怎样让他无论怎样回答都必须拉下拉杆？</p>
    <div className={styles.phrase} aria-label="齐夏的问题">
      {!tokens.length && <span>点击下方词片组句，点已排好的词片可撤回。</span>}
      {tokens.map((id,i) => <button key={id+i} onClick={() => send({type:"REMOVE_QUESTION_TOKEN", index:i})}>{QUESTION_TOKEN_LABELS[id]}</button>)}
    </div>
    <div className="zy-row">{words.map(id => <button className="zy-btn" key={id} data-token-id={id} disabled={tokens.length===5}
      onClick={() => send({type:"ADD_QUESTION_TOKEN",tokenId:id})}>{QUESTION_TOKEN_LABELS[id]}</button>)}</div>
    {!!state.yesNo.branches.length && <p className="zy-muted">他可以挑一个不拉杆的回答。试着让这一问约束下一次回答。</p>}
    <div className="zy-row">
      <button className="zy-btn" onClick={() => send({type:"CLEAR_QUESTION"})}>清空词片</button>
      <button className="zy-btn zy-primary" disabled={!tokens.length || !!state.errors.length} onClick={() => send({type:"SUBMIT_QUESTION"})}>向人蛇提问</button>
    </div>
  </div>;
}

export function Mechanisms({ state, send }: Puzzle) {
  const props = { state,send };
  switch (state.scene) {
    case "aftermath":return <div className="zy-stack">
      <p className="zy-copy">人羊明知自己会死，却没有朝太阳穴开枪。是什么让他绕开了头部？</p>
      <div className={styles.reasons}>{([
        ["avoid-pain","想少受些痛苦"],["protect-mask","怕损坏面具下的东西"],["head-too-hard","头骨挡得住子弹"],
      ] as const).map(([answer, label]) => <button key={answer} className="zy-btn" data-reason={answer}
        disabled={state.aftermath.selectedReason === answer && state.errors.length > 0}
        data-invalid={state.aftermath.selectedReason === answer && state.errors.length > 0}
        onClick={() => send({type:"SUBMIT_AFTERMATH",answer})}>{label}</button>)}</div>
    </div>;
    case "hometown-map":return <Hometowns {...props}/>;
    case "shield-assembly":return <Shield {...props}/>;
    case "harpoon-rescue":return <Rescue {...props}/>;
    case "sky-death":return <Sky {...props}/>;
    case "yes-no":return <Question {...props}/>;
    default:return null;
  }
}
