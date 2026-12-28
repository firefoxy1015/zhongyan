"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { chapterLabel, chapterName, readPreferences, retrySave, saveUnavailable, SETTINGS_DEFAULTS, trialActive, writePreferences, type Preferences } from "../lib/journey";
import type { SoloChapterId } from "../lib/story-chapters/types";
import { AudioMixer } from "../lib/audio-mixer";
import { STORY_BGM_ASSETS, STORY_SFX_ASSETS } from "../lib/story-chapters/audio-assets";
import { CHAPTER_TWO_BGM_ASSETS, CHAPTER_TWO_SFX_ASSETS } from "../lib/chapter-two/audio-assets";
import { Icon, type SymbolName } from "./Icon";

const tracks = { ...STORY_BGM_ASSETS, ...CHAPTER_TWO_BGM_ASSETS };
const sounds = { ...STORY_SFX_ASSETS, ...CHAPTER_TWO_SFX_ASSETS };

function applyPreferences(next: Preferences) {
  const root = document.documentElement;
  root.dataset.motion = next.quietMotion ? "reduced" : "standard";
  root.dataset.text = next.largeText ? "large" : "standard";
}

// Wait for hydration to commit before consuming a one-shot URL or loading a save.
// Strict Mode may dispose the first effect before that storage read.
export function afterHydration(start:()=>void) {
  let mounted=true;
  queueMicrotask(()=>{ if (mounted) start(); });
  return ()=>{ mounted=false; };
}

export function useStage(track: keyof typeof tracks) {
  const [mixer] = useState(() => new AudioMixer(tracks, sounds));
  const [settings, setSettings] = useState(SETTINGS_DEFAULTS);
  const [trial, setTrial] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [heard, setHeard] = useState(false);
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    const check=()=>setTemporary(saveUnavailable());
    const cancel=afterHydration(check);
    window.addEventListener("zhongyan:storage-warning",check);
    window.addEventListener("zhongyan:storage-restored",check);
    return ()=>{
      cancel();
      window.removeEventListener("zhongyan:storage-warning",check);
      window.removeEventListener("zhongyan:storage-restored",check);
    };
  }, []);
  const request = useRef(0);
  const current = useRef(SETTINGS_DEFAULTS);

  useEffect(() => {
    const cancel=afterHydration(()=>{
      const saved = readPreferences();
      applyPreferences(saved);
      current.current = saved;
      mixer.setVolume(saved.musicVolume / 100);
      mixer.setMuted(saved.muted);
      setSettings(saved);
      setTrial(trialActive());
      setReady(true);
    });
    return ()=>{ cancel(); mixer.stop(); };
  }, [mixer]);

  const start = useCallback(() => {
    if (current.current.muted || document.hidden) return;
    const id=++request.current;
    void mixer.start(track).then(started=>{
      if (id===request.current) setHeard(started);
    });
  }, [mixer, track]);

  useEffect(() => {
    if (!ready || settings.muted) return;
    start();
    const resume = () => { if (!document.hidden) start(); };
    const suspend = () => {
      request.current++;
      mixer.stopVoice();
      mixer.stop();
      setHeard(false);
    };
    const visibility = () => document.hidden ? suspend() : resume();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", suspend);
    window.addEventListener("pageshow", resume);
    // First user gesture unlocks audio on mobile browsers that reject autoplay.
    document.addEventListener("click", start, true);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", suspend);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("click", start, true);
    };
  }, [start, mixer, ready, settings.muted]);

  const change = useCallback((values: Partial<Preferences>) => {
    const next = { ...current.current, ...values };
    applyPreferences(next);
    current.current = next;
    setSettings(next);
    writePreferences(next);
    mixer.setMuted(next.muted);
    mixer.setVolume(next.musicVolume / 100);
    if (next.muted) { request.current++; setHeard(false); }
    else start();
  }, [mixer, start]);

  const speak = useCallback((src: string | undefined, manual = false, onComplete?: () => void) => {
    if (!src || (!manual && (current.current.muted || !current.current.autoVoice))) return;
    if (manual && current.current.muted) change({ muted: false });
    setFailed(null);
    void mixer.speak(src, () => setPlaying(src), () => setPlaying(null), () => {
      setPlaying(null);
      setFailed(src);
    }, onComplete);
  }, [mixer, change]);
  const silence = useCallback(() => {
    mixer.stopVoice();
    setFailed(null);
  }, [mixer]);

  return { settings, change, trial, temporary, heard, ready, playing, failed, speak, silence, mixer };
}

export type Stage = ReturnType<typeof useStage>;

export function Embers({ count = 24 }: { count?: number }) {
  return <div className="zy-embers" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => <i key={i} style={{
      left: (i * 37 % 100) + "%", top: (i * 61 % 110) + "%",
      animationDelay: -(i % 11) + "s", animationDuration: (7 + i % 7) + "s",
      "--sway": ((i % 9 - 4) * 6) + "px",
    } as CSSProperties} />)}
  </div>;
}

export function Modal({ title, kicker, close, children, footer, size, extraClass }: {
  title: string; kicker?: string; close: () => void; children: ReactNode;
  footer?: ReactNode; size?: "small" | "large" | "full"; extraClass?: string;
}) {
  const heading = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const previous = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} aria-labelledby={heading} className={"zy-modal " + (extraClass ?? "")} data-size={size}
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const b = event.currentTarget.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) close();
    }}>
    <header>
      <div>{kicker && <small className="zy-kicker">{kicker}</small>}<h2 id={heading}>{title}</h2></div>
      <IconButton label="关闭" icon="close" onClick={close} />
    </header>
    <div className="zy-modal-content">{children}</div>
    {footer && <footer>{footer}</footer>}
  </dialog>;
}

export function IconButton({ icon, label, onClick, active, children }: {
  icon: SymbolName; label: string; onClick: () => void; active?: boolean; children?: ReactNode;
}) {
  return <button type="button" title={label} aria-label={label} aria-pressed={active} className="zy-icon" onClick={onClick}>
    <Icon name={icon} />{children}
  </button>;
}

export function Speak({ stage, src, title = "播放语音" }: { stage: Stage; src?: string; title?: string }) {
  if (!src) return null;
  const active = stage.playing === src;
  const failed = stage.failed === src;
  return <button type="button" className="zy-voice" aria-pressed={active} onClick={() => active ? stage.silence() : stage.speak(src, true)}>
    <Icon name={active ? "pause" : "voice"} size={18} />
    {active ? "停止播放" : failed ? "未能播放，重试" : title}
    {active && <span className="zy-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span>}
  </button>;
}

export function SoundButton({ stage }: { stage: Stage }) {
  const on = stage.heard && !stage.settings.muted;
  return <IconButton label={on ? "静音" : "开启声音"} icon={on ? "sound" : "muted"} onClick={() => stage.change({ muted: on })} />;
}

export function SaveWarning({ stage }: { stage: Stage }) {
  const [failed, setFailed] = useState(false);
  return <>
    <p role="alert" className="zy-error">{failed ? "存档仍未写入。" : "暂时无法存档。"}离开本页可能丢失进度，请允许网站存储或释放空间。</p>
    <button className="zy-btn" onClick={() => setFailed(!retrySave(stage.trial))}><Icon name="save" size={17}/>重试存档</button>
  </>;
}

export function Settings({ stage, close, home = false, help }: {
  stage: Stage; close: () => void; home?: boolean; help?: () => void;
}) {
  const { change, settings } = stage;
  const [canFull, setFull] = useState(false);
  const [full, isFull] = useState(false);
  useEffect(() => {
    function update() { setFull(document.fullscreenEnabled); isFull(!!document.fullscreenElement); }
    update();
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  function choice(label: string, checked: boolean, toggle: () => void, icon: SymbolName) {
    return <button type="button" role="switch" aria-checked={checked} onClick={toggle}>
      <Icon name={icon} size={18} /> {label}<span>{checked ? "开" : "关"}</span>
    </button>;
  }
  return <Modal title={home ? "游戏设置" : "暂停"} kicker={stage.trial ? "测试档 · 不影响主线" : "终焉之地"} close={close} size="small"
    footer={<>
      {!home && <Link href="/" className="zy-btn"><Icon name="home" size={18}/>主菜单</Link>}
      <button type="button" className="zy-btn zy-primary" onClick={close}>{home ? "完成" : "继续游戏"}</button>
    </>}>
    <div className="zy-settings">
      {help && <button onClick={help}><Icon name="rules" size={18}/>本章玩法<span>查看</span></button>}
      {choice("游戏声音", !settings.muted, () => change({ muted: !settings.muted }), "sound")}
      <label>背景音乐<input aria-label="背景音乐" type="range" min={0} max={100} value={settings.musicVolume}
        onChange={e => change({ musicVolume: e.target.valueAsNumber, muted: false })} />{settings.musicVolume}%</label>
      {choice("自动播放对白", settings.autoVoice, () => change({ autoVoice: !settings.autoVoice }), "voice")}
      {choice("减少动态效果", settings.quietMotion, () => change({ quietMotion: !settings.quietMotion }), "eye")}
      {choice("放大正文", settings.largeText, () => change({ largeText: !settings.largeText }), "story")}
      {canFull && choice("全屏", full, () => {
        void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => setFull(false));
      }, "full")}
      {stage.temporary ? <SaveWarning stage={stage}/> : !home && <p className="zy-muted">{stage.trial ? "当前为临时测试档，关闭标签页后清除。" : "进度随行动保存在本机浏览器中。"}</p>}
    </div>
  </Modal>;
}

export function Hud({ id, stage, children, help, beforePause }: {
  id: SoloChapterId; stage: Stage; children?: ReactNode; help?: () => void; beforePause?: () => void;
}) {
  const [paused, pause] = useState(false);
  function open() {
    stage.silence();
    beforePause?.();
    pause(true);
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape" || document.querySelector("dialog[open]") || e.defaultPrevented) return;
      e.preventDefault();
      open();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  });
  return <header className="zy-hud">
    <div className="zy-chapter"><small>{stage.temporary ? "未存档 · " : stage.trial ? "测试 · " : ""}{chapterLabel(id)}</small><b>{chapterName(id)}</b></div>
    <div className="zy-stats">{children}</div>
    <SoundButton stage={stage} />
    <IconButton icon="menu" label="游戏菜单" onClick={open} />
    {paused && <Settings stage={stage} close={() => pause(false)} help={help && (() => { pause(false); help(); })} />}
  </header>;
}

export function Loading({ locked = false }: { locked?: boolean }) {
  return <main className="zy-game zy-centered">
    <Icon name={locked ? "lock" : "compass"} size={46} />
    <h1>{locked ? "此章尚未开启" : "返回终焉之地…"}</h1>
    {locked && <><p>请先完成上一章。</p><Link className="zy-btn zy-primary" href="/?chapters=1">返回章节目录</Link></>}
  </main>;
}
