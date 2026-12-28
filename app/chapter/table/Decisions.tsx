import { useState } from "react";
import { four } from "../../lib/story-chapters/boards";
import { STORY_PORTRAIT_NAMES } from "../../lib/story-chapters/canon";
import { Icon } from "../../game/Icon";
import { Face, type Control } from "./Pieces";
import styles from "./table.module.css";

type Assignment="response"|"plan"|"dao-fate";
const duties:Record<Assignment,Record<string,string>>={
  response:{n:"不同意",y:"同意"},
  plan:{s:"试规则",l:"赌命",m:"抢道"},
  "dao-fate":{p:"潇潇口袋",b:"原处",f:"炉火"},
};

function replaceAt(value:string,i:number,token:string) {
  return value.slice(0,i)+token+value.slice(i+1);
}

export function Assign({raw,move,id}:Control & {id:Assignment}) {
  const [seat,select]=useState(0);
  const members=id==="response" ? four.slice(1) : four;
  const row=raw || "_".repeat(members.length);
  const bags=id==="dao-fate";
  const total=row.split("f").length-1;
  function set(token:string) {
    const next=replaceAt(row,seat,token);
    move(next);
    const empty=next.indexOf("_");
    select(empty<0 ? (seat+1)%members.length : empty);
  }
  return <div className={styles.center}>
    <div className={styles.team} style={{gridTemplateColumns:"repeat("+members.length+",minmax(0,1fr))"}}>
      {members.map((member,i)=><button key={member} data-assignee={member} onClick={()=>select(i)} aria-pressed={seat===i}>
        <Face id={member}/>
        <span key={row[i]} className={styles.assignment} data-mark={row[i]}>{duties[id][row[i]] ?? (bags ? "24 道" : "待定")}</span>
      </button>)}
    </div>
    <output>{STORY_PORTRAIT_NAMES[members[seat]]}{bags ? "的布袋" : id==="response" ? "的态度" : "的职责"}</output>
    <div className={styles.stamps}>{Object.entries(duties[id]).map(([key,name])=>
      <button key={key} data-assign={key} aria-pressed={row[seat]===key} onClick={()=>set(key)}>{name}</button>)}</div>
    {bags && <div className={styles.furnace} data-fire={total}>炉中　{total*24} 颗</div>}
  </div>;
}

export function Bargain({raw,move}:Control) {
  const flags=/^[01]{2}$/.test(raw) ? raw : "00";
  return <div className={styles.center}>
    <div className={styles.pair}>
      {["小眼镜","老吕"].map((name,i)=><button key={i} data-payee={i} aria-pressed={flags[i]==="1"}
        onClick={()=>move(replaceAt(flags,i,flags[i]==="1" ? "0":"1"))}>
        {name}<Icon name="coin" size={38}/><b>{flags[i]==="1" ? "划给齐夏" : "本人保留"}</b>
      </button>)}
    </div>
    <div className={styles.stamps}>
      <button data-payee="free" aria-pressed={raw==="free"} onClick={()=>move("free")}>不要报酬</button>
      <button data-payee="all" aria-pressed={raw==="all-yellow"} onClick={()=>move("all-yellow")}>要黄队所有人的</button>
    </div>
    <p>{raw==="all-yellow" ? "整队的报酬" : raw==="free" ? "不收报酬" : "报酬　"+(+flags[0]+ +flags[1])+" 份"}</p>
  </div>;
}

export function Palm({raw,move,guess}:{guess:boolean}&Control) {
  const flags=raw || "__";
  const extra=raw==="more";
  return <div className={styles.center}>
    <div className={styles.pair}>
      {["左","右"].map((name,i)=>{
        const color=guess ? flags[i]==="b" ? "black" : flags[i]==="w" ? "white" : "hidden" : "hidden";
        const put=!guess && flags[i]==="1";
        return <button key={i} data-palm={i}
          onClick={()=>{
            const token=flags[i];
            const next=guess ? token==="b" ? "w":"b" : token==="1" ? "0" : "1";
            move(replaceAt(guess ? flags : extra || !raw ? "00":flags,i,next));
          }}>
          {name}边的棋子<i key={color} data-color={color} data-away={put}/>
          <b>{guess ? color==="black" ? "猜黑" : color==="white" ? "猜白" : "看不见" : put ? "已放回碗里" : "留在手里"}</b>
        </button>;
      })}
    </div>
    {!guess && <button className="zy-btn" data-palm="more" aria-pressed={extra} onClick={()=>move(extra ? "" : "more")}>再摸一颗</button>}
    {!guess && <p>{extra ? "手伸向了碗口" : "手里剩 "+(2-(raw.split("1").length-1))+" 颗"}</p>}
  </div>;
}

export function Glasses({raw,move}:Control) {
  const flags=raw || "__";
  return <div className={styles.glasses}>
    {["冰凉","灼热"].map((word,i)=><div key={word}>
      <div className={styles.lens} data-hot={!!i}><span/><span/></div>
      <strong>{word}</strong>
      {["真话","假话"].map((truth,n)=>{
        const mark=n ? "f" : "t";
        return <button className="zy-btn" data-lens={i+"-"+mark} key={truth} aria-pressed={flags[i]===mark}
          onClick={()=>move(replaceAt(flags,i,mark))}>只能说{truth}</button>;
      })}
    </div>)}
  </div>;
}

export function Clocks({raw,move}:Control) {
  const times=(raw || ",").split(",");
  return <div className={styles.glasses}>
    {["每件货物","解救人质"].map((name,i)=><div key={name}>
      <label>{name}<input type="number" min={0} max={60} aria-label={name+"分钟"} inputMode="numeric" placeholder="––" value={times[i]}
        onChange={e=>{times[i]=e.target.value;move(times.join(","));}}/></label>
      <small>分钟</small>
      <div className={styles.clockBar}><i style={{width:+times[i]/60*100+"%"}}/></div>
    </div>)}
  </div>;
}

export function Pack({raw,move}:Control) {
  const packed=raw || "0000";
  const loot:[string,number][]=[["张山的地图",0],["奖励袋",20],["队伍筹码",4],["老吕遗物",11]];
  const sum=loot.reduce((acc,[,n],i)=>packed[i]==="1" ? acc+n : acc,0);
  return <div className={styles.center}>
    <div className={styles.items}>{loot.map(([tag,num],i)=>
      <button data-pack={i} aria-pressed={packed[i]==="1"} key={tag} onClick={()=>move(replaceAt(packed,i,packed[i]==="1" ? "0" : "1"))}>
        <Icon name={i>0 ? "coin":"note"} size={24}/>{tag}{!!num && " · "+num}
        <small>{packed[i]==="1" ? "已带上" : "未动"}</small>
      </button>)}</div>
    <p>随身物品　{packed[0]==="1" ? "血画地图、" : ""}{sum} 颗「道」</p>
  </div>;
}

export function Remember({raw,move}:Control) {
  const faces=[...four,"xiao","zhao","han","zhang","li","human-sheep"];
  const marks=raw || "0000000000";
  return <div className={styles.center}>
    <div className={styles.recall}>{faces.map((id,i)=><button key={id} data-recall={id}
      aria-pressed={marks[i]==="1"} onClick={()=>move(replaceAt(marks,i,marks[i]==="1" ? "0" : "1"))}>
      <Face id={id}/>
    </button>)}</div>
    <output>已标记　{faces.filter((_,i)=>marks[i]==="1").map(id=>STORY_PORTRAIT_NAMES[id]).join("、") || "无"}</output>
  </div>;
}

export function Cone({raw,move}:Control) {
  const walls=raw==="walls";
  const boards=walls || !raw ? "_________":raw;
  function hinge(i:number) {
    const section=i*3;
    const face=boards[section];
    const next=face==="o" ? "i" : face==="i" ? "s" : "o";
    move(boards.slice(0,section)+next.repeat(3)+boards.slice(section+3));
  }
  return <div className={styles.center}>
    <div className={styles.cone}>
      <svg role="img" aria-label="九块桌板俯视图" viewBox="-112 -112 224 224">
        <circle r="106" stroke="#966e42" fill="#100c09" strokeDasharray="2 4"/>
        {boards.split("").map((orientation,i)=>
          <g key={i} transform={"rotate("+i*40+")"} data-hinge={orientation}>
            <path d={orientation==="s" ? "M-13 -90 L13 -90 L13 -49 L-13 -49 Z" :
              orientation==="o" ? "M0 -100 L-17 -49 L17 -49 Z" : "M-34 -94 A100 100 0 0 1 34 -94 L0 -1 Z"}/>
            <circle cy={-43} r={4} fill="#ffe6af"/>
          </g>)}
      </svg>
      <div className={styles.controls}>
        {["一","二","三"].map((word,i)=>
          <button className="zy-btn" data-hinge-group={i} key={i} onClick={()=>hinge(i)}>
            第{word}组　{({i:"尖朝内",o:"尖朝外",s:"分开举",_:"待命"} as Record<string,string>)[boards[i*3]]}
          </button>)}
        <button className="zy-btn" data-hinge-group="walls" aria-pressed={walls} onClick={()=>move("walls")}>全部退到墙角</button>
      </div>
    </div>
    <output>{walls ? "分散到房间四角" : "连成一圈　"+(boards.split("_").join("").length)+" / 9"}</output>
  </div>;
}
