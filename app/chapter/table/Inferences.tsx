import { useState } from "react";
import { Icon } from "../../game/Icon";
import { mistakes, type Scrap } from "../../lib/story-chapters/scraps";
import { Face, type Control } from "./Pieces";
import styles from "./table.module.css";
import ink from "./inferences.module.css";

export function CrossOut({raw, move, sheet, rejected}:Control & {sheet:Scrap; rejected:boolean}) {
  const marks = raw || "1".repeat(sheet.lines.length);
  const wrong = rejected ? mistakes(sheet,marks) : [];
  return <div className={ink.page}>
    <h3>{sheet.heading}</h3>
    {sheet.lines.map(([line],i)=>{
      const struck=marks[i]==="0";
      const conflict=wrong.find(m=>m.index===i);
      return <button key={i} type="button" data-scrap={i} data-miss={!!conflict} aria-pressed={struck}
        aria-label={(struck ? "恢复：" : "划掉：")+line}
        onClick={()=>move(marks.slice(0,i)+(struck ? "1" : "0")+marks.slice(i+1))}>
        <small>0{i+1}</small>
        <span>{line}</span>
        <Icon name={conflict ? "warning":struck ? "rewind":"quill"} size={18}/>
        {conflict && <em>{conflict.hint}</em>}
      </button>;
    })}
  </div>;
}

export function TimeLine({raw,move,years}:Control & {years?:string}) {
  const dates=(years ?? ",,,").split(",");
  const seats=["齐夏","乔家劲","甜甜","林檎"];
  const [early,late]=raw.split("").map(Number);
  return <div className={styles.center}>
    <div className={ink.calendar}>
      {[early,late].map((index,i)=><div key={i}><small>{i ? "最晚" : "最早"}</small>
        {dates[index] ? seats[index]+" · "+dates[index] : "待放置"}</div>)}
      <span aria-live="polite">{raw.length===2 ? "相隔 "+Math.abs(+dates[late]-+dates[early])+" 年" : "时间跨度"}</span>
    </div>
    <div className={styles.team}>
      {["qixia","qiao","tiantian","lin"].map((person,i)=><button key={person} data-axis={i}
        onClick={()=>move(raw.includes(String(i)) ? raw.slice(0,raw.indexOf(String(i))) : raw.length<2 ? raw+i : String(i))}
        aria-pressed={raw.includes(String(i))}><Face id={person}/>{dates[i] || "？"}</button>)}
    </div>
    <p className="zy-muted">点选时间轴两端的人。再点一次可以收回。</p>
  </div>;
}

export function Statements({move,raw,kind}:Control & {kind:"bell"|"table"}) {
  const bell=kind==="bell";
  const notes=bell ? ["能力按类别划分","回响消失时会响钟","李尚武的行动与回响有关","听到回响时会响钟"] :
    ["炉火里爆出四蓬火星","饭菜里有人下了毒","听见钟响","手脚失去控制"];
  const bins=bell ? ["江若雪说的","齐夏推测"] : ["亲身经历","怀疑"];
  const id=bell ? "witness":"incident";
  const marks=raw || "____";
  return <div className={ink.ledger}>
    {notes.map((note,i)=><div key={i}>
      <span>{note}</span>
      {bins.map((name,j)=><button type="button" data-file={id+"-"+i+"-"+j} key={j}
        aria-label={note+"，"+name} aria-pressed={marks[i]===String(j)}
        onClick={()=>move(marks.slice(0,i)+(marks[i]===String(j) ? "_" : j)+marks.slice(i+1))}>
        {name}
      </button>)}
    </div>)}
  </div>;
}

const people = ["li","zhang-huanan"];
const transfers=["十万元","掩护逃走","威胁家人","暗下杀心"];

export function Debt({raw,move}:Control) {
  const links=raw || "________";
  const [who,select]=useState(0);
  return <div className={ink.case}>
    <div className={ink.thread}>
      {people.map((id,i)=><button key={id} data-debtor={i} aria-pressed={who===i}
        onClick={()=>select(i)}><Face id={id}/></button>)}
      <div className={ink.relations}>
        {transfers.map((label,i)=>{
          const left=links[i]==="1",right=links[4+i]==="1";
          const k=4*who+i;
          return <button type="button" data-debt={k} key={label} aria-pressed={links[k]==="1"}
            aria-label={(who ? "张华南对李尚武：" : "李尚武对张华南：")+label} data-link={left || right}
            onClick={()=>{
              const list=links.split("");
              list[k]=links[k]==="1" ? "0" : "1";
              for(let j=0;j<4;j++)if (list[4*who+j]==="_")list[4*who+j]="0";
              move(list.join(""));
            }}>
            <i>{right ? "←":""}</i>{label}<i>{left ? "→":""}</i>
          </button>;
        })}
      </div>
    </div>
    <h3>{who ? "张华南" : "李尚武"} 对 {who ? "李尚武" : "张华南"}</h3>
    <p className="zy-muted">箭头表示谁给了钱、提供了掩护、威胁了谁，或想杀掉谁。</p>
  </div>;
}
