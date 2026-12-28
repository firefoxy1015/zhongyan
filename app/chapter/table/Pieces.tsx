"use client";

import Image from "next/image";
import { texture } from "../../game/art";
import { useState, type CSSProperties } from "react";
import { STORY_PORTRAITS, STORY_PORTRAIT_NAMES } from "../../lib/story-chapters/canon";
import { bowlOdds, expedition, four, hotel, roles, sequences } from "../../lib/story-chapters/boards";
import styles from "./table.module.css";

export type Control = { raw:string; move:(raw:string)=>void };

export function Face({ id }: {id:string}) {
  return <span className={styles.face}>
    <Image src={texture(STORY_PORTRAITS[id], true)} alt="" width={180} height={230} unoptimized />
    <b>{STORY_PORTRAIT_NAMES[id]}</b>
  </span>;
}

export function Stepper({ name, current, min, max, change }: {
  name:string; current:number; min:number; max:number; change:(n:number)=>void;
}) {
  return <div className={styles.stepper}>
    <button aria-label={name+"减一"} onClick={()=>change(current-1)} disabled={current<=min}>−</button>
    <output aria-label={name}>{current}</output>
    <button aria-label={name+"加一"} onClick={()=>change(current+1)} disabled={current>=max}>＋</button>
  </div>;
}

export function CoinBox({ raw, move, tickets=false }: Control & {tickets?:boolean}) {
  const n=Number(raw);
  const max=tickets ? 5 : 3;
  const name=tickets ? "投入票箱" : "交给李尚武";
  return <div className={styles.center}>
    <div className={styles.coins}>
      {Array.from({length:max},(_,i)=>
        <button aria-pressed={i<n} data-token={i} key={i}
          aria-label={i<n ? "收回一颗" : name+"一颗"} onClick={()=>move(String(i<n ? n-1 : n+1))}>
          <span>道</span>
        </button>)}
    </div>
    <div className={styles.balance}>
      <p>{tickets ? "齐夏队" : "外出"}　{max-n} 颗</p>
      <p>{name}　{n} 颗</p>
    </div>
    <Stepper name={name} current={n} min={0} max={max} change={v=>move(String(v))}/>
    {!raw && <p className="zy-muted">点筹码移交，或直接操作加减。</p>}
  </div>;
}

export function Team({raw,move,meeting=false}:Control & {meeting?:boolean}) {
  const list=meeting ? [...expedition.slice(1),"han"] : expedition;
  const selected=raw ? raw.split(",") : [];
  const max=meeting ? 3 : 4;
  return <div className={styles.center}>
    <div className={styles.team}>
      {list.map(id=>{
        const active=selected.includes(id);
        return <button key={id} aria-pressed={active} data-member={id} disabled={!active && selected.length===max}
          onClick={()=>move((active ? selected.filter(person=>person!==id) : [...selected,id]).join(","))}>
          <Face id={id}/><span className={styles.tokenMark}>{active ? "◆" : "◇"}</span>
        </button>;
      })}
    </div>
    <p>{meeting ? "已回应" : "外出"}　{selected.length} / {max}　{selected.map(id=>STORY_PORTRAIT_NAMES[id]).join("、")}</p>
  </div>;
}

export function TeamLights({ raw, move }:Control) {
  const lights=(raw || "____").split("");
  return <div className={styles.team}>
    {four.map((id,index)=><button key={id} data-lamp={id} data-color={lights[index]} onClick={()=>{
      lights[index]=lights[index]==="y" ? "g" : "y";
      move(lights.join(""));
    }}>
      <Face id={id}/><span className={styles.lamp}>{lights[index]==="y" ? "黄" : lights[index]==="g" ? "绿" : "未亮"}</span>
    </button>)}
  </div>;
}

export function Years({raw,move}:Control) {
  const [seat,setSeat]=useState(0);
  const slots=(raw || ",,,").split(",");
  return <div className={styles.center}>
    <div className={styles.team}>
      {four.map((id,index)=><button key={id} data-seat={id} aria-pressed={seat===index} onClick={()=>setSeat(index)}>
        <Face id={id}/><b>{slots[index] || "待对时"}</b>
      </button>)}
    </div>
    <p>给{STORY_PORTRAIT_NAMES[four[seat]]}放置年份</p>
    <div className={styles.stamps}>
      {["2006","2019","2022","2068"].map(year=><button key={year} data-year={year} aria-pressed={slots[seat]===year} onClick={()=>{
        slots[seat]=year;
        move(slots.join(","));
        const next=slots.indexOf("");
        if (next!==-1) setSeat(next);
      }}>{year}</button>)}
    </div>
  </div>;
}

export function HandOff({raw,move}:Control) {
  const [first,setFirst]=useState<number|null>(null);
  const order=(raw || "0123").split("");
  return <div className={styles.center}>
    <div className={styles.team}>{hotel.map((id,index)=>
      <button key={id} data-hand={id} onClick={()=>{
        if (first===null) {setFirst(index); return;}
        if (first!==index) {
          [order[index],order[first]]=[order[first],order[index]];
          move(order.join(""));
        }
        setFirst(null);
      }} aria-pressed={first===index}>
        <Face id={id}/>
        <span key={order[index]} className={styles.hand}>{roles[+order[index]]}</span>
      </button>)}
    </div>
    <p>{first!==null ? "要把"+STORY_PORTRAIT_NAMES[hotel[first]]+"的牌交给谁？" : raw ? "身份已重新分配。还可以交换。" : "初始牌面　·　点两张交换"}</p>
    <button className="zy-btn" onClick={()=>{setFirst(null);move("0123");}}>保留原手牌</button>
  </div>;
}

export function Arrange({raw,move,id}:Control & {id:string}) {
  const items=sequences[id];
  const placed=raw ? raw.split(",") : [];
  return <div className={styles.center}>
    {id==="question-order" && <div className={styles.taxi}>
      <span>许流年　/　行程回忆</span>
      <output aria-live="polite">{({parking:"我居然在那里停了两年。",passengers:"今天？今天一个客人也没有。",needs:"我怎么连饿都感觉不到了？"} as Record<string,string>)[placed.at(-1) ?? ""] ?? "车一直在往前开……"}</output>
    </div>}
    {id==="message-order" && <div className={styles.phone}>
      <span>收件箱　/　4</span>
      <b>萱萱　　3 条</b>
      <b>张华南　1 条</b>
      <output aria-live="polite">{placed.includes("reply") ? "已回复陌生号码" : "第四条　未读"}</output>
    </div>}
    <div className={styles.path}>
      {Object.keys(items).map((_,i)=><button key={i} data-position={i} disabled={!placed[i]}
        onClick={()=>move(placed.filter((__,j)=>i!==j).join(","))}>
        <small>0{i+1}</small><b>{items[placed[i]] ?? "… "}</b>
      </button>)}
    </div>
    <div className={styles.stamps}>
      {Object.entries(items).map(([key,text])=>
        <button key={key} data-tile={key} disabled={placed.includes(key)} onClick={()=>move([...placed,key].join(","))}>{text}</button>)}
    </div>
  </div>;
}

export function Amount({value,name,set,unit,digits=3}: {value:string;name:string;set:(v:string)=>void;unit:string;digits?:number}) {
  return <label className={styles.amount}>{name}
    <span><input inputMode="numeric" pattern="[0-9]*" aria-label={name} placeholder="—" maxLength={digits}
      value={value} onChange={e=>{
        const v=e.currentTarget.value.normalize("NFKC");
        if (v.length<=digits && /^\d*$/.test(v)) set(v ? String(Number(v)) : "");
      }}/>{unit}</span>
  </label>;
}

export function Bags({raw,move}:Control) {
  const slots=(raw || ",,,").split(",");
  return <div className={styles.center}>
    <div className={styles.team}>{four.map((id,i)=>
      <div key={id} className={styles.bag}>
        <Face id={id}/>
        <Amount name={STORY_PORTRAIT_NAMES[id]+"的袋子"} value={slots[i]} unit="颗" set={v=>{
          slots[i]=v; move(slots.join(","));
        }}/>
      </div>)}
    </div>
    <p>装袋合计　<strong>{slots.reduce((sum,v)=>sum+Number(v),0)}</strong> 颗</p>
    <button className="zy-btn" disabled={!slots[0]} onClick={()=>move(Array(4).fill(slots[0]).join(","))}>其余三袋跟齐夏一样多</button>
  </div>;
}

export function Ticket({ raw,move,id }:Control & {id:string}) {
  const amounts:Record<string,string>={cash:"原现金",prize:"彩票奖金",tax:"税额"};
  const slots=(raw || ",").split(",");
  return <div className={styles.receipt}>
    <span>兑奖凭据　/　留存联</span>
    {id==="net-check" ? ["支票净额","实际损失"].map((name,i)=>
      <Amount key={name} name={name} unit="万" value={slots[i]} set={v=>{
        slots[i]=v; move(slots.join(","));
      }}/>) : <Amount value={raw} set={move} unit="万" name={amounts[id]}/>}
  </div>;
}

export function DayWheel({raw,move,name}:Control & {name:string}) {
  const current=+raw;
  return <div className={styles.center}>
    <div className={styles.dial} role="group" aria-label={name+"日期盘"}>
      <b>{name}<br/>{current ? "第 "+current+" 天" :"？"}</b>
      {Array.from({length:12},(_,i)=><button key={i} style={{"--angle":(i+1)*30+"deg"} as CSSProperties}
        data-day={i+1} aria-pressed={i+1===current} onClick={()=>move(String(i+1))}>{i+1}</button>)}
    </div>
    <Stepper current={current} min={1} max={12} name={name} change={v=>move(String(v))}/>
  </div>;
}

function GoStones({black,white}: {black:number;white:number}) {
  const count=black+white;
  return <div className={styles.stones} aria-hidden="true">
    {Array.from({length:count},(_,i)=>{
      // A golden-angle spiral keeps all 100 stones inside the painted rim.
      const distance=45*Math.sqrt(i/Math.max(1,count));
      const color=Math.floor((i+1)*black/count)>Math.floor(i*black/count) ? "black" : "white";
      return <i key={i} data-stone={color} style={{left:50+distance*Math.cos(2.4*i)+"%",top:50+distance*Math.sin(2.4*i)+"%"}}/>;
    })}
  </div>;
}

export function SplitBoard({black,white}:{black:number;white:number}) {
  return <div className={styles.bowls}>
    <GoStones black={black} white={white}/>
    <GoStones black={50-black} white={50-white}/>
  </div>;
}

export function Odds({raw,move,split}:Control & {split:string}) {
  const [black,white]=(split || "25,25").split(",").map(Number);
  const left=black+white;
  const pair=(raw || ",").split(",");
  const [n,d]=pair.map(Number);
  const message=!pair[0] || !pair[1] ? "在纸上记下一个分数，等值也算。" : !d ? "分母不能为零。" :
    n>d ? "分子大于分母，胜算会超过十成。" : "我的估计　"+(100*n/d).toFixed(3)+"%";
  return <div className={styles.go}>
    <SplitBoard black={black} white={white}/>
    <div className={styles.equation}>
      <span>左碗<b>{black} / {left}</b></span>
      <b>＋</b>
      <span>右碗<b>{50-black} / {100-left}</b></span>
    </div>
    <div className={styles.ratio}>
      <span>两碗之和<br/>再除以二</span>
      <b>＝</b>
      <div>
        {["胜率分子","胜率分母"].map((name,i)=>
          <Amount key={name} name={name} value={pair[i]} unit="" set={v=>{pair[i]=v;move(pair.join(","));}}/>)}
      </div>
    </div>
    <output className={styles.odds}>{message}</output>
  </div>;
}

export function Bowls({ raw,move }:Control) {
  const counts=(raw || "25,25").split(",").map(Number);
  const [black,white]=counts;
  const odds=bowlOdds(black,white);
  return <div className={styles.go}>
    <SplitBoard black={black} white={white}/>
    <div className={styles.stats}>
      <p>左　{black} 黑　{white} 白</p><p>右　{50-black} 黑　{50-white} 白</p>
    </div>
    {["黑子","白子"].map((color,i)=>{
      const change=(n:number)=>{counts[i]=n;move(counts.join(","));};
      return <div className={styles.rail} key={color}>
        <label>{color}</label>
        <button aria-label={color+"移到左碗"} disabled={counts[i]>=50} onClick={()=>change(counts[i]+1)}>←</button>
        <input type="range" dir="rtl" min={0} max={50} step={1} value={counts[i]} aria-label={"左碗"+color}
          aria-valuetext={"左碗 "+counts[i]+" 颗，右碗 "+(50-counts[i])+" 颗"} onChange={e=>change(+e.currentTarget.value)}/>
        <button aria-label={color+"移到右碗"} disabled={counts[i]<=0} onClick={()=>change(counts[i]-1)}>→</button>
      </div>;
    })}
    <div className={styles.forecast}>
      <output className={styles.odds}>{odds===null ? "不能留空碗" : "黑子胜率　"+(100*odds).toFixed(3)+"%"}</output>
      <button className="zy-btn" disabled={raw==="25,25"} onClick={()=>move("25,25")}>{raw ? "重新均分" : "保持均分"}</button>
    </div>
  </div>;
}
