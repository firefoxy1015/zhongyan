"use client";

import Image from "next/image";
import { texture } from "../../game/art";
import { useState, type CSSProperties } from "react";
import { Icon, type SymbolName } from "../../game/Icon";
import { STORY_PORTRAITS } from "../../lib/story-chapters/canon";
import { scrapFor } from "../../lib/story-chapters/scraps";
import { CrossOut, Debt, Statements, TimeLine } from "./Inferences";
import { Traces, SpySeat, Pouch, Promises, Assembly, Oath } from "./Keepsakes";
import { sequences } from "../../lib/story-chapters/boards";
import type { StoryChapterState, StoryScene } from "../../lib/story-chapters/types";
import { deal, label, type Move } from "./layout";
import { Arrange, Bags, Bowls, CoinBox, DayWheel, Face, HandOff, Odds, Team, TeamLights, Stepper, Ticket, Years, type Control } from "./Pieces";
import { Archives, Blackboard, Grinding, IronBox, RabbitRoom, Shredder, SwordThreads } from "./Mechanics";
import { EchoItems, Footsteps, FourRewards, KeepOne, LastSeconds, Offer, Route, TakeTwo, type Actions } from "./Encounters";
import { Assign, Bargain, Clocks, Cone, Glasses, Pack, Palm, Remember } from "./Decisions";
import styles from "./table.module.css";

const portraitFields=["tester","front","stopper","liar-target"];
const labels: Record<string,string> = {
  "hide":"藏到桌板后","destroy":"扔进火里","wear":"戴上它",
};
const iconFor: Record<string,SymbolName> = {
  "take-hook-pay-dao":"coin","one-dao":"coin","none":"close","life":"warning","teacher":"users",
  "rat-pocket":"mask","sealed-can":"lock","light-switch":"star","open-silver":"key","add-silver-return":"lock",
  "remove-gold-return":"key","remove-silver":"key","send-key":"key","return-again":"rewind","keep-box":"clock",
  "bowl-then-stone":"dice","stone-then-bowl":"dice","pig-chooses-stone":"mask",
  "eye":"eye","smell":"compass","sound":"voice","vision":"eye","moldy-plastic":"clue","clean-zippo":"clue",
  "keep-asked":"hand","keep-other":"hand","refuse":"close","key-tank-valve-two-steps":"key","both-reachable":"key",
  "hide":"lock","wear":"mask","destroy":"warning","grind-all-mix":"reset","split-by-shape":"eye","pick-random-two":"dice",
};
function Cards({field,state,choose}:Actions) {
  const current=state.answers[field.id];
  return <div className={styles.cards} data-slips={field.id}>
    {deal(field).map(o=>{
      const hasFace=portraitFields.includes(field.id) && !!STORY_PORTRAITS[o.value];
      return <button key={o.value} data-choice={o.value} aria-pressed={current===o.value} onClick={()=>choose(o.value)}>
        {hasFace ? <Face id={o.value}/> : <>
          <Icon name={current===o.value ? "check" : iconFor[o.value] ?? "hand"} size={20}/>
          <span>{labels[o.value] ?? label(o)}</span>
        </>}
      </button>;
    })}
  </div>;
}

function Trade({raw,move}:Control) {
  const taken=raw.includes("hook");
  const paid=raw.includes("pay");
  function act(v:string) {
    move(raw==="hook" || raw==="pay" ? raw+","+v : v);
  }
  return <div className={styles.center}>
    <div className={styles.counter}>
      <span>{taken ? "医生拿到了鱼钩" : "鱼钩与线"}</span>
      <span>{paid ? "桌上放了一颗「道」" : "口袋里还有四颗"}</span>
    </div>
    <div className={styles.stamps}>
      <button disabled={taken} data-tool="hook" onClick={()=>act("hook")}>把鱼钩递给医生</button>
      <button disabled={paid} data-tool="pay" onClick={()=>act("pay")}>留下一颗「道」</button>
      <button data-tool="door" aria-pressed={raw==="door"} onClick={()=>move("door")}>独自跟进里屋</button>
      <button data-tool="leave" aria-pressed={raw==="leave"} onClick={()=>move("leave")}>放弃交易离开</button>
    </div>
    <p className="zy-muted">{raw==="door" ? "离开同伴，你就只有一个人了。" : raw==="leave" ? "什么也没带走。" :
      taken && paid ? raw.startsWith("pay") ? "已先付钱，后递出鱼钩。" : "已递出鱼钩，留下筹码。" :
      "先后次序由你决定。确认前都可以重新安排。"}</p>
  </div>;
}

function ReturnPurse({state,choose}:Actions) {
  const pick = state.answers["return-purse"];
  const held = state.daoLedger.qixiaParty;
  return <div className={styles.center}>
    <div className={styles.purses}>
      <div>张山伸出了手</div>
      {([["little-glasses","小眼镜"],["old-lu","老吕"]] as const).map(([id,name])=>
        <button type="button" key={id} data-choice={id} aria-label={"退还"+name+"那袋"}
          aria-pressed={pick===id} onClick={()=>choose(pick===id ? "" : id)}>
          <svg viewBox="0 0 110 118" aria-hidden="true">
            <path d="M39 7Q47 1 54 8Q64 0 72 8L62 27Q92 48 96 83Q98 110 56 111Q10 112 13 83Q15 54 48 27Z" fill="#765131" stroke="#d3ac71" strokeWidth="1.5"/>
            <path d="M36 102Q21 82 46 39M61 33Q80 57 82 86M57 29L61 11M29 95Q59 110 82 91" stroke="#c89458" fill="none" strokeWidth="2"/>
            <path d="M44 24L68 28M41 29L66 24M65 26Q91 14 97 36M65 27L91 49" stroke="#dd7250" fill="none" strokeWidth="4"/>
            <text x="55" y="83" textAnchor="middle" fontSize="28" fill="#ffde98">19</text>
          </svg>
          <span>{name}</span>
        </button>)}
    </div>
    <p aria-live="polite">{pick ? "交还一袋后，我会留下 "+(held-19)+" 颗" : "我的口袋里有 "+held+" 颗「道」"}</p>
    <p className="zy-muted">四袋报酬　＋　两袋赌注　＋　余下一颗</p>
  </div>;
}

function Secret({state,field,choose}:Actions) {
  const [shown,reveal]=useState(!!state.answers[field.id]);
  return <div className={styles.center}>
    <button className={styles.secret} data-revealed={shown} onClick={()=>reveal(!shown)}>
      <span>{shown ? "不要告诉任何人你还记得" : "翻开身份牌"}</span>
    </button>
    {shown && <Cards field={field} state={state} choose={choose}/>}
  </div>;
}

function Statement({state,field,choose}:Actions) {
  const words=[["now-only","现在"],["cans","这个房间中有一个道"],["five-minutes","五分钟之内"]];
  return <blockquote className={styles.statement}>“{words.map(([value,word],i)=><span key={word}>
    <button data-choice={value} aria-pressed={state.answers[field.id]===value} onClick={()=>choose(value)}>{word}</button>
    {i===1 && "，"}
  </span>)}找到，它就归你们。”</blockquote>;
}

const positions: Record<string, Record<string,[string,number,number]>> = {
  shelter:{"lit-store":["便利店",18,52],"dark-alley":["暗巷",81,36],"stay-open":["原地",51,78]},
  counter:{"move-seat":["移动座椅",50,76],"open-door":["推开车门",18,34],"wait-partner":["等小刘",81,36]},
  "highway-action":{"wait-in-car":["留在车里",50,80],"walk-through-light":["穿过光幕",70,26],"abandon-walk":["沿车流走",19,53]},
  location:{"rat-pocket":["上衣口袋",50,84],"sealed-can":["罐头",16,79],"light-switch":["灯钮",84,34]},
  tool:{"iron-plate":["圆铁板",31,77],gate:["铁门",56,17],chair:["回去找椅子",18,38]},
  "first-hit":{back:["熊背",72,27],plate:["铁板",40,78],"old-lu":["老吕",15,84]},
  "second-hit":{paw:["前掌",80,67],nose:["鼻子",68,37],wall:["墙面",21,42]},
  "stone-action":{"side-dodge":["向侧面跳开",22,60],"keep-running":["往前跑",50,22],"look-up":["抬头确认",79,61]},
  "rope-action":{"qiao-pull":["让乔家劲拉绳",24,32],"board-block":["举板挡住",50,76],"han-run":["让韩一墨跑",78,32]},
  destination:{pharmacy:["药店",73,44],"go-club":["围棋社",20,23],warehouse:["仓库",30,76]},
};
function Target({state,field,choose,image}:Actions & {image:string}) {
  return <div className={styles.target} style={{backgroundImage:"url("+texture(image)+")"}}>
    {deal(field).map(option=>{
      const [name,x,y]=positions[field.id][option.value];
      const actor=option.value==="old-lu" ? "old-lu" : option.value==="rat-pocket" ? "human-rat" : null;
      return <button key={option.value} data-choice={option.value} aria-pressed={option.value===state.answers[field.id]}
        style={{left:x+"%",top:y+"%"}} onClick={()=>choose(option.value)}>
        {actor && <Image alt={actor==="old-lu" ? "老吕" : "人鼠"} src={texture(STORY_PORTRAITS[actor], true)} width={180} height={260} unoptimized/>}
        {name}
      </button>;
    })}
  </div>;
}

function Tactics({field,state,choose}:Actions) {
  const pattern=state.answers.others ?? "pending";
  return <div className={styles.center}>
    <div className={styles.formation} data-pattern={pattern}>
      <div>铁板</div>
      <b>{({qixia:"齐",qiao:"乔","old-lu":"吕"} as Record<string,string>)[state.answers.front] ?? "?"}</b>
      <b data-guide={state.answers.guide}>{state.answers.guide==="everyone-shouts" ? "喊" : state.answers.guide ? "齐" : "?"}</b>
      <span>{Array.from({length:8},(_,i)=><i style={{"--i":i} as CSSProperties} key={i}/>)}</span>
    </div>
    <Cards field={field} state={state} choose={choose}/>
  </div>;
}

export function Workshop({scene,state,move:step,choose,arrange,image}: {
  scene:StoryScene;state:StoryChapterState;move:Move;choose:(value:string)=>void;arrange:(value:string)=>void;image:string;
}) {
  const {id}=step;
  const control={raw:state.pieces[id] ?? "",move:arrange};
  const field=step.fields[0];
  const props={state,field,choose};
  const sheet=scrapFor(id);
  if (sheet) return <CrossOut sheet={sheet} rejected={state.errors.some(e=>e.fieldId===id)} {...control}/>;
  if (sequences[id]) return <Arrange {...control} id={id}/>;
  if (positions[id]) return <Target {...props} image={image}/>;
  if (scene.id==="c5-formation") return <Tactics {...props}/>;
  if (scene.id==="c11-two-medicines") return <Grinding {...control} dose={id==="daily-dose"} state={state}/>;
  switch(id) {
    case "home-conclusion":return <Traces {...control}/>;
    case "spy-slot":return <SpySeat {...control}/>;
    case "reward-custody":return <Pouch {...props}/>;
    case "promises":return <Promises {...control}/>;
    case "zhao-proposal":return <Assembly {...control}/>;
    case "target":return <Oath {...control}/>;
    case "response":case "plan":case "dao-fate":return <Assign id={id} {...control}/>;
    case "year-conclusion":return <TimeLine {...control} years={state.pieces.years}/>;
    case "incident":case "witness":return <Statements {...control} kind={id==="incident" ? "table" : "bell"}/>;
    case "ties":return <Debt {...control}/>;
    case "return-purse":return <ReturnPurse {...props}/>;
    case "payment":return <Bargain {...control}/>;
    case "action":case "silence-means":return <Palm guess={id==="silence-means"} {...control}/>;
    case "truth-map":return <Glasses {...control}/>;
    case "timers":return <Clocks {...control}/>;
    case "qixia-carry":return <Pack {...control}/>;
    case "rememberer":return <Remember {...control}/>;
    case "defense":return <Cone {...control}/>;
    case "physical":case "knowledge":return <SwordThreads {...control}/>;
    case "relay":return <IronBox {...control}/>;
    case "destructible":return <Shredder {...control}/>;
    case "date":return <Archives {...control}/>;
    case "ymwdh-tail":return <Blackboard {...control}/>;
    case "ox-ledger":return <div className={styles.center}>
      <div className={styles.counterBalance}>入场前　1 颗　／　三轮<br/>每轮门票 1 颗，奖金 2 颗</div>
      <Stepper current={Number(control.raw)} name="结余筹码" min={0} max={10} change={n=>arrange(String(n))} />
    </div>;
    case "prisoners":case "objects":return <RabbitRoom {...control} objects={id==="objects"} people={state.pieces.prisoners}/>;
    case "trade": return <Trade {...control}/>;
    case "explorers": case "core": return <Team {...control} meeting={id==="core"}/>;
    case "dao": case "tickets": return <CoinBox {...control} tickets={id==="tickets"}/>;
    case "years": return <Years {...control}/>;
    case "teams": return <TeamLights {...control}/>;
    case "roles": return <HandOff {...control}/>;
    case "wording": return <Statement {...props}/>;
    case "bags": return <Bags {...control}/>;
    case "cash": case "prize": case "tax": case "net-check": return <Ticket {...control} id={id}/>;
    case "body-day": case "mind-day": return <DayWheel {...control} name={step.label}/>;
    case "split": return <Bowls {...control}/>;
    case "probability": return <Odds {...control} split={state.pieces.split}/>;
    case "memory-action": return <Secret {...props}/>;
    case "mask-action":return <div className={styles.center}>
      <Image className={styles.mask} alt="空猪面具" src="/art/display/chapter-08/human-pig-mask-v1.webp" width={220} height={180} unoptimized />
      <Cards {...props}/></div>;
    case "first":case "second":case "third":case "qixia-role":case "qiao-role":
    case "opening":case "distance":case "control-window":return <LastSeconds {...props}/>;
    case "movement":return <Footsteps {...control}/>;
    case "pair":return <TakeTwo {...control}/>;
    case "keep":return <KeepOne {...props}/>;
    case "before":case "after":return <EchoItems {...props}/>;
    case "amu-payment":return <Offer {...control}/>;
    case "walk-distance":return <Route {...control}/>;
    case "first-reward":return <FourRewards {...control}/>;
    default:return <Cards {...props}/>;
  }
}
