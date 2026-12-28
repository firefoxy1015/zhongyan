"use client";

import { Icon } from "../../game/Icon";
import type { StoryChapterState, StoryPuzzleField } from "../../lib/story-chapters/types";
import { deal } from "./layout";
import { Face, type Control } from "./Pieces";
import styles from "./table.module.css";

export type Actions = { field: StoryPuzzleField; state: StoryChapterState; choose:(value:string)=>void };
type Order = [agent:string,action:string,fromX:number,fromY:number,toX:number,toY:number];
const orders:Record<string,Order> = {
  "fair-boxing":["张山","公平对垒",79,26,44,58],
  "chair-ambush":["椅子","抢先出手",24,35,72,26],
  hide:["甜甜","到她身后",51,74,58,88],
  "front-fighter":["正面","接手",49,26,50,54],
  leave:["出口","离开",19,70,4,60],
  "help-zhang":["张山","帮他",79,64,52,62],
  "box-first":["铁盒","抢先手",19,72,47,35],
  "rush-two-knives":["对面","冲过去",49,23,50,49],
  "wait-dog":["地狗","等他来",80,65,66,59],
  "coat-guard":["外衣","护臂后退",20,25,12,80],
  "bare-hand":["短刀","空手接",52,70,78,23],
  "send-zhang":["章晨泽","到前面",80,28,67,40],
  "oldlu-grapple":["老吕","牵制光头",75,24,27,51],
  "zhang-precision":["章晨泽","使出玻璃",20,47,74,57],
  "dog-rescue":["地狗","等他救场",57,77,33,58],
  "qiao-knee":["乔家劲","侧身顶膝",23,24,58,38],
  rebuild:["铁板","重新抬起",18,74,39,60],
  "qixia-run":["齐夏","起身冲刺",70,76,20,75],
  "glasses-taunt":["小眼镜","出声引走",18,28,59,45],
  "everyone-silent":["所有人","保持安静",50,76,50,76],
  "old-lu-bait":["老吕","推到前面",81,28,57,50],
  "fight-bear":["黑熊","徒手搏斗",78,78,56,52],
  "call-zero":["计时器","大声叫停",17,25,45,28],
  "open-gate":["铁门","手动抬起",81,21,52,15],
};

export function LastSeconds({field,choose,state}:Actions) {
  const step=field.id;
  const current=state.answers[step];
  const [,,x,y,tx,ty]=orders[current] ?? [];
  const hall=["opening","distance","control-window"].includes(step);
  const duel=step.endsWith("-role");
  const digits=hall ? ({opening:"01",distance:"02","control-window":"03"} as Record<string,string>)[step] :
    duel ? (step==="qixia-role" ? "齐夏" : "乔家劲") : step==="first" ? "00:20" : step==="second" ? "< 00:20" : "00:00";
  const location=hall ? "旅馆走廊　／　撤离" : duel ? "分队房　／　接应" : "黄队　／　指令预演";
  return <div className={styles.center}>
    <div className={styles.fight}>
      <div className={styles.countdown}><span>{location}</span><b>{digits}</b></div>
      <div className={styles.arena} data-turn={step} data-floor={hall ? "hall" : duel ? "gate" : "arena"}>
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M15 5 H85 L96 20 V85 L85 95 H15 L4 85 V20Z" fill="none" stroke="#e5bd8b66" strokeWidth=".45"/>
          <path d="M45 5 H55 M45 95 H55" fill="none" stroke="#e5bd8b99" strokeWidth="2"/>
          {current && <path key={current} d={`M${x} ${y} Q${x} ${ty} ${tx} ${ty}`} fill="none"
            stroke="#ffe4ac" strokeWidth="3" strokeDasharray="5 5" vectorEffect="non-scaling-stroke"/>}
        </svg>
        {deal(field).map(o=>{
          const [agent,order,left,top]=orders[o.value];
          return <button key={o.value} aria-pressed={current===o.value} onClick={()=>choose(o.value)}
            data-choice={o.value} style={{left:left+"%",top:top+"%"}}>
            <b>{agent}</b><small>{order}</small>
          </button>;
        })}
      </div>
    </div>
    <output className="zy-muted">{current ? orders[current].slice(0,2).join("　→　") : hall || duel ? "点场内的人或物来发令。" : "点场内的人或物来发令，思考时倒计时暂停。"}</output>
  </div>;
}

export function Footsteps({raw,move}:Control) {
  const steps=Number(raw)||0;
  const noisy=raw==="shout-run";
  const dark=raw==="dash-dark";
  return <div className={styles.center}>
    <div className={styles.night} data-dark={dark} data-noisy={noisy}>
      <div className={styles.noise}><Icon name={noisy?"sound":"muted"} size={20}/>
        {Array.from({length:12},(_,i)=><i key={i} data-lit={i<(noisy ? 12 : dark ? 7 : steps ? 2 : 0)}/>)}
      </div>
      <div className={styles.paces}>
        {["墙角","一步","两步","三步"].map((text,i)=><span data-lit={steps>=i && !dark && !noisy} key={i}>
          {steps===i && !dark && !noisy ? <Icon name="users" size={24}/> : <i/>}
          {text}
        </span>)}
      </div>
    </div>
    <output aria-live="polite">{noisy ? "喊声在巷子里回荡。它转过头来了。" : dark ? "火光越来越远。四面都有虫鸣。" :
      steps ? ["","先退半个身位。鞋跟没有碰到石头。","身边的人跟了上来。我的手没有松开。","三步。它还停在原处。"][steps] : "我在原地站住，抬起手示意同伴。"}</output>
    <div className={styles.stamps}>
      <button data-choice="shout-run" aria-pressed={noisy} onClick={()=>move("shout-run")}>喊人快跑</button>
      <button data-choice="slow-silent" disabled={steps===3} aria-pressed={steps>0} onClick={()=>move(String(steps+1))}>轻退一步　{steps}/3</button>
      <button data-choice="dash-dark" aria-pressed={dark} onClick={()=>move("dash-dark")}>冲进暗处</button>
    </div>
  </div>;
}

const tones:Record<string,string>={b:"黑",w:"白"};
export function TakeTwo({raw,move}:Control) {
  return <div className={styles.center}>
    <div className={styles.pair}>
      {["b","w"].map((tone,i)=><button data-take={tone} disabled={raw.length>=2}
        key={tone} onClick={()=>move(raw+tone)}><i data-color={i ? "white" : "black"}/>取一颗{tones[tone]}子</button>)}
    </div>
    <div className={styles.handSlots}>{[0,1].map(i=>
      <button disabled={!raw[i]} key={i} onClick={()=>move(raw.slice(0,i)+raw.slice(i+1))}>
        {raw[i] ? "放回"+tones[raw[i]]+"子" : "掌心空着"}
      </button>)}</div>
  </div>;
}

export function KeepOne({field,choose,state}:Actions) {
  const reply=state.answers.question;
  const valid=reply==="what-would-other-say";
  const kept=state.answers[field.id];
  return <div className={styles.center}>
    <p aria-live="polite">{valid ? "林檎看着我举起的手，咬了咬嘴唇：“白色。”" :
      reply==="is-this-black" ? "她不能回答“是”或“否”。就算改问颜色，两种回答也可能相反。" :
      "哪一颗安全……她只能说颜色。这个问题该怎么答？"}</p>
    <div className={styles.pair}>
      {["keep-asked","keep-other"].map((choice,i)=>
        <button key={choice} aria-pressed={kept===choice} data-choice={choice} onClick={()=>choose(choice)}>
          {i ? "另一只手" : "我举起的手"}<i data-color="hidden"/>
          <b>{kept===choice ? "留在手里" : kept && kept!=="refuse" ? "交给人猪" : "留下这颗"}</b>
        </button>)}
    </div>
    <button className="zy-btn" aria-pressed={kept==="refuse"} data-choice="refuse" onClick={()=>choose("refuse")}>拒绝交子</button>
    {!valid && <span className="zy-muted">可以先回到「问哪一句」调整问法。</span>}
  </div>;
}

export function EchoItems({field,choose,state}:Actions) {
  const selected=state.answers[field.id];
  return <div className={styles.evidenceTray}>
    {deal(field).map(({value,label})=>
      <button key={value} data-choice={value} aria-pressed={selected===value} onClick={()=>choose(value)}>
        {["nothing","dao"].includes(value) ? <Icon name={value==="dao" ? "coin" : "close"} size={38}/> : <i/>}
        <b>{label}</b>
      </button>)}
  </div>;
}

export function Offer({raw,move}:Control) {
  const amounts=(raw || ",").split(",");
  return <div className={styles.center}>
    {["阿目答应给他","实际落在地上"].map((label,index)=>
      <div key={index} className={styles.offer}>
        <p>{label}　{amounts[index]||"？"} 颗</p>
        <div>{[0,5,10,15,20].map(n=><button key={n} data-offer={index+"-"+n}
          aria-pressed={amounts[index]===String(n)} onClick={()=>{amounts[index]=String(n);move(amounts.join(","));}}>
          {n===0 ? "无" : <><Icon name="coin" size={17}/>{n}</>}
        </button>)}</div>
      </div>)}
  </div>;
}

export function Route({raw,move}:Control) {
  const values=(raw || ",").split(",");
  const dist=+values[1];
  return <div className={styles.center}>
    <div className={styles.road}>
      <svg viewBox="0 0 300 106" aria-hidden="true">
        <path d="M0 54H300 M0 79H100V105 M78 0V79 M200 106V76H283V0 M212 0V54 M174 0V34H130V0" fill="none" stroke="#382b1c8a" strokeWidth="2"/>
        <path d="M20 54H78V79H112V54H155V32H174V54H230V76H282V19" pathLength="60" strokeDasharray={dist+" 61"} fill="none" stroke="#83190c" strokeWidth={dist?4:0}/>
        <circle cx="20" cy="54" r="4" fill="#83190c"/>
      </svg>
      <small>地图背面　·　血迹</small>
    </div>
    <div className={styles.handSlots}>
      {["小时","公里"].map((unit,i)=><label key={unit}>
        <input aria-label={unit} type="number" inputMode="numeric" min="0" max="60" placeholder="—"
          value={values[i]} onChange={e=>{values[i]=e.currentTarget.value;move(values.join(","));}}/>{unit}多</label>)}
    </div>
  </div>;
}

export function FourRewards({raw,move}:Control) {
  const tokens=(raw||"____").split("");
  return <div className={styles.center}>
    <div className={styles.recipients}>
      {["li","qixia"].map(id=><div key={id}><Face id={id}/><p>{tokens.filter(k=>k===id[0]).length} 颗</p></div>)}
    </div>
    <div className={styles.offer}>
      <div>{tokens.map((owner,i)=><button key={i} data-reward={i} aria-pressed={owner!=="_"} onClick={()=>{
        tokens[i]=owner==="l" ? "q" : "l";
        move(tokens.join(""));
      }}><Icon name="coin" size={17}/>{owner==="l" ? "李" : owner==="q" ? "齐" : "待分"}</button>)}</div>
    </div>
  </div>;
}
