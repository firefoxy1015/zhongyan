"use client";

import { useState } from "react";
import { Icon, type SymbolName } from "../../game/Icon";
import { inspectRelay, type RelayTool } from "../../lib/story-chapters/relay";
import type { StoryChapterState } from "../../lib/story-chapters/types";
import { Face, Stepper, type Control } from "./Pieces";
import styles from "./table.module.css";

const exhibits = [
  ["ceiling","头顶","整片天花板，没有一块碎屑"],
  ["voice","遗言","他叫了我的名字，又两次提到七黑剑"],
  ["blade","剑身","我和乔家劲两个人才够得着力"],
  ["engraving","剑柄","三个刻字在死者视线背面"],
];

export function SwordThreads({raw,move}:Control) {
  const placed=raw ? raw.split(",") : [];
  return <div className={styles.center}>
    <div className={styles.exhibits}>
      {exhibits.map(([id,name,line])=>{
        const selected=placed.includes(id);
        return <button key={id} type="button" data-thread={id} aria-pressed={selected}
          disabled={placed.length===2 && !selected}
          onClick={()=>move((selected ? placed.filter(v=>v!==id) : [...placed,id]).join(","))}>
          <i aria-hidden="true"/><strong>{name}</strong><span>{line}</span>
        </button>;
      })}
    </div>
    <output className={styles.link}>
      <b>{exhibits.find(([id])=>id===placed[0])?.[1] ?? "？"}</b><Icon name="link"/>
      <b>{exhibits.find(([id])=>id===placed[1])?.[1] ?? "？"}</b>
    </output>
  </div>;
}

const relayLabels:Record<RelayTool,string>={
  lock:"扣上",key:"解开",send:"交江若雪送走",wait:"让她等到超时",open:"开盒取信",
};
export function IronBox({raw,move}:Control) {
  const {room,gold,silver,trips,result}=inspectRelay(raw)!;
  const lin=room==="lin";
  const lock=lin ? gold : silver;
  const color=lin ? "金" : "银";
  const locks=gold && silver ? "双锁" : gold ? "金锁" : silver ? "银锁" : "未上锁";
  const notes={
    awaiting:(lin ? "林檎" : "齐夏")+"手中是"+color+"钥匙，铁盒"+(gold || silver ? "挂着"+locks : "没有上锁")+"。",
    exposed:"盒子没上锁。送出后，江若雪能直接看见里面的信。",
    timeout:"江若雪手里还有货，三分钟要到了。继续等可能会死人。",
    read:"信封仍然完好。确认交接方案后再拆信。",
    delayed:"试推了四趟，我还没读到信。再拖就来不及了。",
  };
  const options:RelayTool[]=[lock ? "key":"lock","send","wait"];
  if (!lin && !gold && !silver) options.unshift("open");
  function add(tool: RelayTool) {
    // Consecutive lock and key actions by the same owner cancel each other.
    const prev=raw ? raw.split(".") : [];
    if (tool==="lock" && prev.at(-1)==="key" || tool==="key" && prev.at(-1)==="lock") prev.pop();
    else prev.push(tool);
    move(prev.join("."));
  }
  return <div className={styles.center}>
    <div className={styles.relay} data-room={room} data-locks={locks} data-result={result}>
      <Face id="lin"/>
      <div className={styles.track}>
        <small>交接 {trips} / 4</small>
        <div className={styles.parcel} data-left={lin} key={trips}>
          {gold && <i><Icon name="lock" size={17}/>金</i>}
          {silver && <i data-metal="silver"><Icon name="lock" size={17}/>银</i>}
          {!gold && !silver && (result==="read" ? "信封" : "无锁")}
        </div>
      </div>
      <Face id="qixia"/>
    </div>
    <p aria-live="polite">{notes[result]}</p>
    {result==="awaiting" ? <div className={styles.stamps}>
      {options.map(tool=><button key={tool} data-relay={tool} onClick={()=>add(tool)}>
        <Icon name={({open:"story",send:"begin",key:"key",lock:"lock",wait:"clock"} as const)[tool]} size={16}/>
        {relayLabels[tool]}{(tool==="key"||tool==="lock") && color+"锁"}
      </button>)}
    </div> : <button className="zy-btn" onClick={()=>move("")}>重走一遍</button>}
    {raw && <ol className={styles.itinerary}>{raw.split(".").map((t,i)=><li key={i}>{relayLabels[t as RelayTool]}</li>)}</ol>}
  </div>;
}

export function Shredder({raw,move}:Control) {
  const placement=raw || "____";
  const items:[SymbolName,string][]=[["story","信纸"],["key","钥匙"],["hand","铁盒"],["lock","锁头"]];
  return <div className={styles.sorter}>
    {items.map(([symbol,label],i)=><div key={symbol}>
      <span><Icon name={symbol} size={19}/>{label}</span>
      {["送达","可粉碎"].map((title,k)=><button key={title} aria-pressed={placement[i]===String(k)}
        onClick={()=>move(placement.slice(0,i)+k+placement.slice(i+1))} data-destroy={i+"-"+k}>{title}</button>)}
    </div>)}
  </div>;
}

export function Archives({raw,move}:Control) {
  const screen=raw.padEnd(8,"_");
  return <div className={styles.center}>
    <div className={styles.keypad}>
      <output aria-live="polite">收件箱 · 检索日期<b>{screen.slice(0,4)}-{screen.slice(4,6)}-{screen.slice(6)}</b></output>
      {["1","2","3","4","5","6","7","8","9","重输","0","退格"].map(k=>
        <button key={k} data-phone-key={k} disabled={k.length===1 && raw.length>=8}
          onClick={()=>move(k==="重输" ? "" : k==="退格" ? raw.slice(0,-1) : raw+k)}>{k}</button>)}
    </div>
    <p className="zy-muted">年　月　日　／　八位数字</p>
  </div>;
}

export function Blackboard({raw,move}:Control) {
  return <div className={styles.center}>
    <div className={styles.chalk}>
      <div>Y　M　W　D　H</div>
      <output>{raw[0]||"＿"}　{raw[1]||"＿"}</output>
    </div>
    <div className={styles.stamps}>
      {["Y","S","D","M"].map(letter=>
        <button data-chalk={letter} key={letter} disabled={raw.length>=2} onClick={()=>move(raw+letter)}>{letter}</button>)}
      <button disabled={!raw} onClick={()=>move(raw.slice(0,-1))}>擦掉一格</button>
    </div>
  </div>;
}

const stations=[
  ["t","水缸"],["h","距墙两步"],["c","手铐旁"],
];
export function RabbitRoom({raw,move,objects,people}:Control & {objects:boolean; people?:string}) {
  const [selected,focus]=useState<number|null>(null);
  const positions=raw || "__";
  const next=selected ?? Math.max(0,positions.indexOf("_"));
  const actors=["章晨泽","李尚武"];
  const labels=objects ? ["钥匙","水阀"] : actors;
  function place(key:string){
    const spots=positions.split("");
    spots[next]=key;
    move(spots.join(""));
    focus(null);
  }
  return <div className={styles.center}>
    <div className={styles.reconstruction}>
      {stations.map(([key,label])=>{
        const items=labels.filter((_,i)=>positions[i]===key);
        const held=objects ? actors.filter((_,i)=>people?.[i]===key) : [];
        return <button key={key} data-station={key} disabled={!objects && key==="h"}
          onClick={()=>place(key)} aria-pressed={positions[next]===key}>
          <span>{label}</span>
          {held.map(person=><i key={person}>{person}</i>)}
          {items.map(item=><b key={item}>{item}</b>)}
        </button>;
      })}
    </div>
    <div className={styles.stamps}>
      {labels.map((item,i)=><button key={item} data-place-piece={i} aria-pressed={next===i} onClick={()=>focus(i)}>{item} · {stations.find(([k])=>k===positions[i])?.[1] ?? "待放"}</button>)}
    </div>
    <p className="zy-muted">点场地放置「{labels[next]}」，点名字能改放。</p>
  </div>;
}

export function Grinding({raw,move,dose,state}:Control & {dose:boolean; state:StoryChapterState}) {
  const whole=state.pieces.transform;
  const mixed=whole==="mixed";
  const progress=Number(whole)||0;
  const n=dose ? +raw : 0;
  const count=n || (mixed ? 1 : 20);
  return <div className={styles.center}>
    <div className={styles.mortar} key={whole+"-"+n} data-mixed={mixed} data-count={n} data-grind={progress}>
      {Array.from({length:count},(_,i)=><i key={i} data-powder={i<progress*5} style={{animationDelay:i*.012+"s"}}/>)}
    </div>
    {dose ? <>
      <output>{n ? "每份占整盘的 1 / "+n : "尚未分装"}</output>
      <Stepper current={n} change={v=>move(String(v))} name="分装份数" min={1} max={20}/>
      <div className={styles.rail}>
        <span>1</span>
        <input type="range" aria-label="分装" min={1} max={20} step={1} value={n||1} onChange={e=>move(e.target.value)}/>
        <span>20</span>
      </div>
    </> : <>
      <p role="status">{mixed ? "盘里的两种粉末已经混匀。" : raw==="shape" ? "外观上几乎分不出两堆的区别。" :
        raw==="draw" ? "已经两两配对，里面的成分还不知道。" : "已研碎 "+progress*5+" / 20"}</p>
      <div className={styles.stamps}>
        <button data-operation="grind" disabled={mixed || progress>=4} onClick={()=>move(String(progress+1))}>转动研杵</button>
        <button data-operation="mix" disabled={progress!==4} onClick={()=>move("mixed")}>拌匀</button>
        <button data-operation="draw" aria-pressed={raw==="draw"} onClick={()=>move("draw")}>随机配对</button>
        <button data-operation="shape" aria-pressed={raw==="shape"} onClick={()=>move("shape")}>按形状分</button>
      </div>
    </>}
  </div>;
}
