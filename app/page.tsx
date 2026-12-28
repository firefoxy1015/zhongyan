"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Icon } from "./game/Icon";
import { afterHydration, Embers, Modal, Settings, SoundButton, useStage } from "./game/Shell";
import { chapterLabel, chapterName, chapterPath, gameStorage, prepareTestChapter, readJourney, retrySave, saveUnavailable } from "./lib/journey";
import { SOLO_CHAPTER_IDS, type SoloChapterId } from "./lib/story-chapters/types";
import { assetPath, gameParams } from "./lib/delivery";
import styles from "./title.module.css";

const places = [
  "", "requiem/interrogation", "chapter-02/harpoon-wall-rig", "chapter-03/ruined-convenience-store",
  "chapter-04/warehouse", "chapter-05/underground-arena", "chapter-06/abandoned-restaurant",
  "chapter-07/go-club", "chapter-08/rabbit-escape-room", "chapter-09/dog-hotel-corridor",
  "chapter-10/termination-highway", "chapter-11/reality-taxi",
];

function DebugPortal({ close }: { close: () => void }) {
  const [unavailable,warn]=useState(false);
  function enter(id: SoloChapterId) {
    prepareTestChapter(gameStorage(true), id);
    if (saveUnavailable(true) && !retrySave(true)) { warn(true); return; }
    window.location.assign(chapterPath(id, true, true));
  }
  return <Modal title="测试人员调试入口" kicker="普通用户请勿点击" close={close}>
    <p className="zy-copy">从选定章节的第一幕开始。跳章使用本标签页的临时测试档，不会改写主线存档。</p>
    {unavailable && <p role="alert" className="zy-error">请先允许浏览器保存本标签页的数据。测试档无法写入，已取消跳转。</p>}
    <div className={styles.debugList}>
      {SOLO_CHAPTER_IDS.map(id => <button key={id} className="zy-btn" onClick={() => enter(id)}>直接进入{chapterLabel(id)}</button>)}
    </div>
  </Modal>;
}

type Journey = ReturnType<typeof readJourney>;
function ChapterSelect({ journey, close }: { journey: Journey; close: () => void }) {
  const [chosen, choose] = useState(journey.resume);
  const [confirm, setConfirm] = useState(false);
  const started = journey.ongoing.includes(chosen);
  const done = journey.completed.includes(chosen);
  const enter = (fresh: boolean) => window.location.assign(chapterPath(chosen, fresh, false));
  return <Modal title="章节目录" kicker={"已完成 " + journey.completed.length + " / " + SOLO_CHAPTER_IDS.length} size="large" close={close}>
    <div className={styles.chapters}>
      <div className={styles.chosen}>
        <div key={chosen} className={styles.place} style={{ backgroundImage: "url(" + assetPath("/art/" + (chosen === 1 ? "" : "display/") + places[chosen] + "-v1.webp") + ")" }}>
          <small>{chapterLabel(chosen)}</small><h3>{chapterName(chosen)}</h3>
        </div>
        {confirm ? <div className="zy-stack">
          <p>从本章开头重玩？本章的行动记录将重置，已解锁章节保留。</p>
          <div className="zy-row">
            <button className="zy-btn" onClick={() => setConfirm(false)}>取消</button>
            <button className="zy-btn zy-primary" onClick={() => enter(true)}>确认重玩</button>
          </div>
        </div> : <div className="zy-row">
          <button className="zy-btn zy-primary" onClick={() => done && !started ? setConfirm(true) : enter(false)}>
            <Icon name="begin" size={17}/>{started ? "继续本章" : done ? "重玩本章" : "进入本章"}
          </button>
          {started && <button className="zy-btn" onClick={() => setConfirm(true)}>从头重玩</button>}
        </div>}
      </div>
      <nav className={styles.chapterList} aria-label="全部章节">
        {SOLO_CHAPTER_IDS.map(id => {
          const open = journey.unlocked.includes(id);
          const current = journey.ongoing.includes(id);
          const completed = journey.completed.includes(id);
          return <button key={id} disabled={!open} aria-pressed={chosen === id}
            onClick={() => { choose(id); setConfirm(false); }}>
            <small>{String(id).padStart(2,"0")}</small>
            <span>{open ? chapterName(id) : "尚未开启"}</span>
            <Icon name={!open ? "lock" : current ? "save" : completed ? "check" : "star"} size={16} />
          </button>;
        })}
      </nav>
    </div>
  </Modal>;
}

type Overlay = "settings" | "chapters" | "debug" | null;

export default function Home() {
  const stage = useStage("second-cycle");
  const [journey, setJourney] = useState<Journey | null>(null);
  const [overlay, show] = useState<Overlay>(null);
  const [selection, select] = useState(0);
  useEffect(() => {
    const params = gameParams();
    if (params.get("fresh") === "1") {
      window.location.replace(chapterPath(1, true));
      return;
    }
    function update() { setJourney(readJourney(gameStorage(false))); }
    const cancel=afterHydration(()=>{
      update();
      if (params.get("chapters") === "1") show("chapters");
    });
    window.addEventListener("pageshow", update);
    window.addEventListener("storage", update);
    window.addEventListener("zhongyan:storage-restored", update);
    return () => {
      cancel();
      window.removeEventListener("pageshow", update);
      window.removeEventListener("storage", update);
      window.removeEventListener("zhongyan:storage-restored", update);
    };
  }, []);
  const resume = journey?.resume ?? 1;
  const continuing = journey?.started && !journey.finished;
  function open(panel: Overlay) {
    if (panel) stage.mixer.playSfx("evidence-swap");
    show(panel);
  }
  const close = () => show(null);
  const actions = [
    { name: journey?.finished ? "回顾旅程" : continuing ? "继续游戏" : "开始游戏",
      run: () => journey?.finished ? open("chapters") : window.location.assign(chapterPath(resume, false, false)) },
    { name: "章节目录", run: () => open("chapters") },
    { name: "游戏设置", run: () => open("settings") },
  ];
  return <main className={"zy-game " + styles.title}>
    <div className={styles.art} aria-hidden="true"/>
    <Embers count={45}/>
    <header className={styles.top}>
      <div className={styles.edition}><Icon name="compass" size={26} /><span>终焉之地</span></div>
      <SoundButton stage={stage}/>
    </header>
    <div className={styles.main}>
      <h1><Image src="/art/requiem/inscription-v1.webp" alt="十日终焉" unoptimized priority width={2172} height={724}/></h1>
      <div className={styles.caption}><i/>TEN DAYS OF FINALITY<i/></div>
      <nav className={styles.actions} aria-label="主菜单" onMouseLeave={() => select(0)}
        onKeyDown={e => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          const buttons = Array.from(e.currentTarget.querySelectorAll("button"));
          const index = buttons.indexOf(e.target as HTMLButtonElement);
          buttons[(index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length].focus();
        }}>
        {actions.map(({ name, run }, i) => <button type="button" key={i}
          disabled={!journey} onClick={run} onMouseEnter={() => select(i)} onFocus={() => select(i)} data-active={selection === i}>
          <span className={styles.cursor}/>{name}<i/>
        </button>)}
      </nav>
      {stage.temporary ? <p className={styles.resume} role="alert">无法存档，请允许网站存储</p> : continuing && <p className={styles.resume}><Icon name="save" size={14}/>{chapterLabel(resume)} · {chapterName(resume)}{journey?.inDanger && " · 重试"}</p>}
    </div>
    <footer className={styles.foot}>
      <span>原作：杀虫队队员　/　非官方同人游戏</span>
      <button onClick={() => open("debug")}><Icon name="warning" size={14}/>测试人员调试入口<span>普通用户请勿点击</span></button>
    </footer>
    {overlay === "debug" && <DebugPortal close={close} />}
    {overlay === "chapters" && journey && <ChapterSelect journey={journey} close={close}/>}
    {overlay === "settings" && <Settings home stage={stage} close={close} />}
  </main>;
}
