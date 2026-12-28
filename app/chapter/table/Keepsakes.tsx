"use client";

import { useState } from "react";
import Image from "next/image";
import { Icon } from "../../game/Icon";
import type { Actions } from "./Encounters";
import { Amount, Face, type Control } from "./Pieces";
import styles from "./keepsakes.module.css";

const traces = [
  ["翻看照片", "海边那张合影。海还在，可镜头里只剩下我一个人。"],
  ["回拨「A」", "「您好，您所拨打的号码是空号……」不可能。一个小时前，明明还听见了她的声音。"],
  ["翻开衬衣", "胸口的针脚围出一只小羊。我的衣服一破就扔，我从来不会缝衣服。"],
];

export function Traces({raw,move}:Control) {
  const seen=raw.slice(0,3);
  const selected=raw[3];
  const [looking,look]=useState("");
  const focus=looking && seen.includes(looking) ? looking : selected ?? seen.at(-1);
  function inspect(index:string) {
    look(index);
    if (!seen.includes(index)) move(seen+index);
    else if (seen.length===3) move(seen+(selected===index ? "" : index));
  }
  return <div className={styles.home}>
    <div className={styles.desk}>
      <Image src="/art/requiem/stitch-v1.webp" width={1672} height={941} alt="木桌上依次放着相片、手机和旧衬衣" unoptimized/>
      {traces.map(([title],i)=><button type="button" key={title}
        data-trace={i} aria-pressed={String(i)===selected}
        data-seen={seen.includes(String(i))} onClick={()=>inspect(String(i))}>
        <span>{title}</span>
      </button>)}
    </div>
    <div aria-live="polite">
      <p key={focus}>{focus ? traces[+focus][1] : "掉下来的碎屑，已经落到了照片上。"}</p>
      <small>{seen.length<3 ? "还没查看 · "+(3-seen.length)+" 件" :
        selected ? "留下了"+["相片","手机","衬衣"][+selected]+"。再点可以换。" :
        "哪一件是她亲手碰过、我自己却做不出来的？再点一次，把它留下。"}</small>
    </div>
  </div>;
}

function flip(value:string, index:number) {
  return value.slice(0,index)+(value[index]==="0" ? "1" : "0")+value.slice(index+1);
}

export function SpySeat({raw,move}:Control) {
  const seats=raw || "10";
  return <div className={styles.lineup}>
    <p aria-live="polite">胜方　{3+[...seats].filter(bit=>bit==="1").length} / 4 人</p>
    <p>发信 · 林檎　 收信 · 齐夏　 人质 · 章晨泽</p>
    <div className={styles.row}>
      {["old-lu","jiang-ruoxue"].map((person,i)=><button key={person} data-spy={person}
        aria-pressed={seats[i]==="1"} onClick={()=>move(flip(seats,i))}>
        <Face id={person}/>
        <span>{seats[i]==="1" ? "队内 · 撤下" : "队外 · 接纳"}</span>
      </button>)}
    </div>
    <p>{seats==="00" ? "席位空了。地狗还没松手。" : seats==="11" ? "多出一人。地狗在等我的解释。" :
      seats==="10" ? "老吕已经死了，可他的名字还在队伍里。" : "江若雪站到了林檎身旁。"}</p>
  </div>;
}

const bags = [
  ["qixia-pocket","qixia","随身口袋"],
  ["oldlu-body","old-lu","遗物"],
  ["reward-bag","zhang","同伴收好"],
];

export function Pouch({state,field,choose}:Actions) {
  const pick=state.answers[field.id];
  return <div className={styles.lineup}>
    <p>地狗的布包 · 二十颗</p>
    <div className={styles.row}>
      {bags.map(([value,id,name])=><button key={id} aria-pressed={pick===value}
        data-choice={value} onClick={()=>choose(pick===value ? "" : value)}>
        <Face id={id}/><span>{name}</span>
        <div className={styles.gold} aria-hidden="true">
          {pick===value && Array.from({length:20},(_,i)=><i key={i} style={{animationDelay:(i*22)+"ms"}}/>)}
        </div>
      </button>)}
    </div>
  </div>;
}

const lines = [
  ["谋划","不用下场，替我们出主意。"],
  ["冲锋","每次都由你第一个上。"],
  ["援手","出去以后，麻烦我帮你解决。"],
  ["报酬","先给你一百颗「道」。"],
];

export function Promises({raw,move}:Control) {
  const slots=raw || "__";
  const [target,pick]=useState<number|null>(null);
  const active=target ?? (slots[0]!=="_" ? 1 : 0);
  function assign(index:number) {
    const changed=slots.split("");
    if (changed[active]===String(index)) {
      changed[active]="_";
    } else {
      if (changed[1-active]===String(index)) changed[1-active]="_";
      changed[active]=String(index);
    }
    move(changed.join("")==="__" ? "" : changed.join(""));
    pick(changed[active]!=="_" && changed[1-active]==="_" ? 1-active : active);
  }
  return <div className={styles.promises}>
    <div className={styles.row}>
      {["li","han"].map((id,i)=><button key={id} data-hearer={id} aria-pressed={active===i} onClick={()=>pick(i)}>
        <Face id={id}/><span>{lines[+slots[i]]?.[0] ?? "未承诺"}</span>
      </button>)}
    </div>
    <div className={styles.speech}>
      <p aria-live="polite">齐夏对{active ? "韩一墨" : "李尚武"}说</p>
      {lines.map(([,line],i)=><button key={i} data-promise={i}
        onClick={()=>assign(i)} aria-pressed={slots[active]===String(i)}>
        <span>{line}</span>
        {slots.includes(String(i)) && <small>{slots[0]===String(i) ? "李" : "韩"}</small>}
      </button>)}
    </div>
  </div>;
}

export function Assembly({raw,move}:Control) {
  const seats=raw || "100";
  const number=6+[...seats].filter(bit=>bit==="1").length;
  return <div className={styles.lineup}>
    <p aria-live="polite">同行 {number} 人　·　另一边 {9-number} 人</p>
    <p>齐夏　乔家劲　甜甜　林檎　李尚武　韩一墨</p>
    <div className={styles.row}>
      {["xiao","zhang","zhao"].map((id,i)=><button key={id} data-join={id}
        aria-pressed={seats[i]==="1"} onClick={()=>move(flip(seats,i))}>
        <Face id={id}/><span>{seats[i]==="1" ? "同行" : "另一边"}</span>
      </button>)}
    </div>
    <p>点人像改变站位。肖冉已经挽住了我的胳膊。</p>
  </div>;
}

export function Oath({raw,move}:Control) {
  const [days,goal]=(raw || ",").split(",");
  const daily=Number(goal)/Number(days);
  return <div className={styles.oath}>
    <Icon name="clock" size={34}/>
    <Amount value={days} digits={2} name="期限" unit="天" set={v=>move(v+","+goal)}/>
    <Amount value={goal} digits={4} name="全队目标" unit="颗" set={v=>move(days+","+v)}/>
    <p aria-live="polite">{goal && days ? "平均每天得攒 "+Number(daily.toFixed(2))+" 颗。" : "门在变小。时间不多了。"}</p>
  </div>;
}
