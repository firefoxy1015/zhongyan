"use client";

import Link from "next/link";
import Image from "next/image";
import { texture } from "./art";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { STORY_PORTRAIT_NAMES, STORY_PORTRAITS } from "../lib/story-chapters/canon";
import { chapterLabel, chapterPath } from "../lib/journey";
import type { SoloChapterId } from "../lib/story-chapters/types";
import { Icon, type SymbolName } from "./Icon";
import { Embers, Modal, SaveWarning, Speak, type Stage } from "./Shell";
import { Lens } from "./Lens";
import styles from "./adventure.module.css";

export type Finding = {
  id: string;
  name: string;
  text: string;
  x: number;
  y: number;
  icon?: SymbolName;
  cost?: number;
  photo?: string;
  assetId?: string;
};
export type Line = { id: string; who: string; text: string; src?: string };
export type Exhibit = { id: string; name: string; photo: string };

type AdventureProps = {
  background: string; heading: string; location: string; narration: string; stage: Stage;
  portraits: readonly string[]; injuries?: Record<string,string>; exhibits?: Exhibit[];
  lines: Line[]; points: Finding[]; found: readonly string[]; observe: (id: string) => void;
  action: string; run: () => void; notes: ReactNode; help: () => void; replay?: () => void;
  sceneId: string; done?: boolean; second?: boolean; primaryIcon?: SymbolName; live?: boolean;
  atmosphere?: ReactNode;
};

function Biography({ id, lines, stage, close, injury }: {
  id: string; lines: Line[]; stage: Stage; close: () => void; injury?: string;
}) {
  const name = STORY_PORTRAIT_NAMES[id];
  const spoken = lines.filter(line => line.who === name.split("（")[0]);
  return <Modal title={name} kicker={injury ?? "在场人物"} size="small" close={close}>
    <div className="zy-stack">
      <Image unoptimized src={texture(STORY_PORTRAITS[id])} alt={name} width={560} height={800} className={styles.closeup}/>
      {spoken.map(l => <div className="zy-stack" key={l.id}>
        <p className="zy-copy">“{l.text}”</p>
        <Speak stage={stage} src={l.src}/>
      </div>)}
    </div>
  </Modal>;
}

export function FindingList({ points }: { points: Finding[] }) {
  return <div className={styles.facts}>{points.map(p => <div key={p.id}>
    <b>{p.name}</b><p className="zy-copy">{p.text}</p>
  </div>)}</div>;
}

function Transcript({children}:{children:ReactNode}) {
  const reader=useRef<HTMLDivElement>(null);
  const [more,setMore]=useState<"down"|"up"|null>(null);
  useEffect(()=>{
    const area=reader.current!;
    const update=()=>{
      const distance=area.scrollHeight-area.clientHeight;
      setMore(distance<3 ? null : distance-area.scrollTop>2 ? "down" : "up");
    };
    const observer=new ResizeObserver(update);
    observer.observe(area);
    observer.observe(area.firstElementChild!);
    area.addEventListener("scroll",update,{passive:true});
    update();
    return ()=>{
      area.removeEventListener("scroll",update);
      observer.disconnect();
    };
  },[]);
  return <div className={styles.transcript} data-more={more}>
    <div className={styles.reader} ref={reader} tabIndex={0} aria-live="polite" aria-label="现场记录">
      <div>{children}</div>
    </div>
    {more && <button type="button" className={styles.readMore} aria-label={more==="down" ? "向下查看余下文字" : "回到文字开头"} onClick={()=>{
      const area=reader.current!;
      area.scrollBy({top:more==="down" ? Math.max(36,area.clientHeight-34) : -area.scrollHeight});
    }}>{more==="down" ? "↓" : "↑"}</button>}
  </div>;
}

export function Adventure({ background, heading, location, narration, stage, portraits, exhibits = [], injuries = {},
  lines, points, found, observe, action, run, notes, help, replay, sceneId, done = false, second = false, primaryIcon = "hand",
  live = true, atmosphere }: AdventureProps) {
  const [selected, pick] = useState<string | null>(null);
  const [person, inspect] = useState<string | null>(null);
  const [journal, note] = useState(false);
  const [lineId, jump] = useState<string | null>(null);
  const [prop, zoom] = useState<Exhibit | null>(null);
  const [lens, magnify] = useState(false);
  const [showGoal, hint] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const active = lines.find(l => l.id === lineId) ?? lines[0];
  const index = active ? lines.indexOf(active) : -1;
  const viewed = points.find(p => p.id === selected);
  const count = points.filter(p => found.includes(p.id)).length;
  const complete = count === points.length;
  const { speak, silence } = stage;

  const nextId = lines[index + 1]?.id;
  useEffect(() => {
    if (!live || !active?.src || !stage.ready) return;
    let activeScene=true;
    // Strict Mode can remount before first paint. Never play from a stale queue.
    queueMicrotask(()=>{
      if (!activeScene || document.hidden || document.querySelector("dialog[open]")) return;
      speak(active.src, false, ()=>{
        if (activeScene && nextId && !document.hidden && !document.querySelector("dialog[open]")) jump(nextId);
      });
    });
    return ()=>{activeScene=false;silence();};
  }, [live, active?.src, nextId, stage.ready, speak, silence]);

  useEffect(() => {
    const current = rail.current?.querySelector("figure[data-speaking=true]");
    if (current && rail.current?.dataset.many === "true") current.scrollIntoView({ block:"nearest", inline:"nearest" });
  }, [active?.who]);

  function pan(direction:number) {
    const strip=rail.current;
    if (strip) strip.scrollBy({left:direction*strip.clientWidth*.8});
  }
  function close() { silence(); inspect(null); note(false); zoom(null); magnify(false); }
  function look(point: Finding) {
    if (!found.includes(point.id)) {
      observe(point.id);
      stage.mixer.playSfx("evidence-swap");
    }
    silence();
    pick(point.id);
    hint(false);
  }
  function changeLine(direction: number) {
    const line = lines[index + direction];
    if (!line) return;
    silence();
    jump(line.id);
  }

  return <section className={styles.location} data-scene-id={sceneId} data-done={done} data-framed={background.startsWith("/art/requiem/")}>
    <div className={styles.scenery} style={{ backgroundImage:"url(" + texture(background) + ")" }} />
    <div className={styles.vignette}/>
    <Embers count={18} />
    <div className={styles.area}>
      {background.startsWith("/art/requiem/") && <div className={styles.plate} style={{backgroundImage:"url(" + texture(background) + ")"}}/>}
      <div className={styles.title}>
        <span className="zy-kicker">{location}</span>
        <h1>{heading}</h1>
      </div>
      <div className={styles.field}>
        {atmosphere}
        {points.map((p, i) => {
          const seen = found.includes(p.id);
          return <button key={p.id} type="button" data-observation-id={p.id} className={styles.hotspot}
            data-found={seen} data-selected={p.id === selected} data-highlight={showGoal && !seen}
            aria-label={"查看" + p.name} aria-pressed={seen}
            style={{ "--x":p.x + "%", "--y":p.y + "%", "--offset":i * .22 + "s" } as CSSProperties}
            onClick={() => look(p)}>
            <i><Icon name={seen ? "check" : p.icon ?? "clue"} size={20}/></i>
            <span>{p.name}{!seen && !!p.cost && <small> −{p.cost}分</small>}</span>
          </button>;
        })}
      </div>
      {exhibits.map(item => <button key={item.id} className={styles.prop} data-stage-prop-id={item.id} onClick={() => {silence();zoom(item);}}>
        <Image src={texture(item.photo)} alt={item.name} data-asset-id={item.id} unoptimized width={240} height={175} />
        <span>{item.name}</span>
      </button>)}
    </div>
    <div className={styles.cast} aria-label="在场人物">
      <div className={styles.castHeading}><span>在场</span>{portraits.length > 4 && <div className={styles.arrows}>
        <button type="button" aria-label="上一组人物" onClick={()=>pan(-1)}>‹</button>
        <small>{portraits.length} 人</small>
        <button type="button" aria-label="下一组人物" onClick={()=>pan(1)}>›</button>
      </div>}</div>
      <div className={styles.portraits + (second ? " " + styles.characters : "")}
        data-many={portraits.length > 4} data-portrait-count={portraits.length} ref={rail} aria-label="当前人物">
        {portraits.map((id,i) => {
          const name = STORY_PORTRAIT_NAMES[id];
          if (!name || !STORY_PORTRAITS[id]) return null;
          const speaking = active?.who === name.split("（")[0] && !viewed;
          return <figure data-speaking={!!speaking} data-portrait-index={i} data-portrait-id={id} key={id}>
            <button type="button" aria-label={"查看" + name + "立绘"} onClick={() => {
              silence(); inspect(id);
            }}>
              <Image unoptimized loading="eager" alt={name} src={texture(STORY_PORTRAITS[id], true)} width={420} height={620} />
            </button>
            <figcaption>{name.split("（")[0]}{injuries[id] && <small>{injuries[id]}</small>}</figcaption>
          </figure>;
        })}
      </div>
    </div>
    <div className={styles.dock}>
      <nav aria-label="现场工具">
        <button type="button" onClick={help}><Icon name="rules" size={17}/>玩法</button>
        <button type="button" aria-label="放大现场" className={styles.lens} onClick={() => { silence(); magnify(true); }}><Icon name="full" size={17}/>细看</button>
        <button type="button" onClick={() => { silence(); note(true); }}><Icon name="note" size={17}/>手记</button>
        {replay && <button type="button" onClick={() => {silence(); replay();}}><Icon name="rewind" size={17}/>重看动画</button>}
        {!!points.length && <button type="button" className={styles.count} onClick={() => {
          const next = points.find(p => !found.includes(p.id));
          if (next) hint(!showGoal);
          else note(true);
        }}><Icon name="eye" size={18}/>调查 {count}/{points.length}</button>}
      </nav>
      <Transcript key={viewed?.id ?? active?.id ?? sceneId}>
        {viewed ?
          <div className={styles.finding}>
            {viewed.photo && <Image alt={viewed.name} data-asset-id={viewed.assetId} src={texture(viewed.photo)} width={136} height={96} unoptimized/>}
            <div><p className="zy-kicker">已记入手记　·　{viewed.name}</p><p className="zy-copy">{viewed.text}</p></div>
            <button type="button" aria-label="收起观察" onClick={() => pick(null)}><Icon name="close" size={18}/></button>
          </div> : <>
            <p className={styles.narration}>{narration}</p>
            {active && <div className={styles.line} aria-label="剧情对白">
              <div className={styles.talk}>
                <strong>{active.who}</strong>
                <Speak stage={stage} src={active.src} />
                {lines.length > 1 && <div className={styles.arrows}>
                  <button type="button" aria-label="上一句对白" disabled={index <= 0} onClick={() => changeLine(-1)}>‹</button>
                  <small>{index + 1} / {lines.length}</small>
                  <button type="button" aria-label="下一句对白" disabled={index >= lines.length-1} onClick={() => changeLine(1)}>›</button>
                </div>}
              </div>
              <blockquote>“{active.text}”</blockquote>
            </div>}
          </>}
      </Transcript>
      <div className={styles.command}>
        {!complete && <p>{showGoal ? "寻找画面中闪光的标记" : "还有 " + (points.length-count) + " 处待查"}</p>}
        <button type="button" className={"zy-btn " + (complete ? "zy-primary" : "")}
          data-scene-action={sceneId} onClick={() => {
            if (!complete) { hint(true); return; }
            pick(null); silence(); run();
          }}>
          <Icon name={complete ? primaryIcon : "clue"} size={18}/>
          {complete ? action : "寻找线索"}
        </button>
      </div>
    </div>
    {person && <Biography id={person} lines={lines} stage={stage} close={close} injury={injuries[person]}/>}
    {journal && <Modal title="齐夏的手记" kicker={location} close={close}>{notes}</Modal>}
    {lens && <Lens title={heading} src={background} close={close}/>}
    {prop && <Modal title={prop.name} kicker="现场物证" close={close} size="small">
      <Image unoptimized alt={prop.name} src={texture(prop.photo)} width={450} height={450} className={styles.exhibit}/>
    </Modal>}
  </section>;
}

export function Ending({ stage, chapter, next, title, children, backdrop, retry, button }: {
  stage: Stage; chapter: SoloChapterId; next?: SoloChapterId; title: string; children: ReactNode;
  backdrop: string; retry?: () => void; button?: string;
}) {
  return <section className={styles.ending} data-ending={retry ? "death" : "complete"} style={{ backgroundImage:"url(" + texture(backdrop) + ")" }}>
    <Embers/>
    <article>
      <p className="zy-kicker">{chapterLabel(chapter)}　／　{retry ? "制裁" : "完成"}</p>
      <h1>{title}</h1>
      {children}
      <div className="zy-row">
        {retry && <button className="zy-btn zy-primary" onClick={retry}><Icon name="reset" size={17}/>{button ?? "回到检查点"}</button>}
        {stage.temporary ? <SaveWarning stage={stage}/> : next && <a className="zy-btn zy-primary" href={chapterPath(next,true,stage.trial)}>进入第{next}章<Icon name="begin" size={18}/></a>}
        <Link className="zy-btn" href="/?chapters=1">返回章节目录</Link>
      </div>
    </article>
  </section>;
}
