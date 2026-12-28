import { assetPath } from "./delivery.ts";

type Sound = { src: string };

/** One current score, one speaker, and a short-lived set of diegetic effects. */
export class AudioMixer<B extends string, S extends string> {
  private bgm: HTMLAudioElement | null = null;
  private track: B | null = null;
  private voice: HTMLAudioElement | null = null;
  private voiceEnd: (() => void) | null = null;
  private effects = new Set<HTMLAudioElement>();
  private muted = false;
  private volume = 1;

  private readonly tracks: Record<B, Sound>;
  private readonly sounds: Record<S, Sound>;
  constructor(tracks: Record<B, Sound>, sounds: Record<S, Sound>) {
    this.tracks = tracks;
    this.sounds = sounds;
  }

  private balance() {
    if (this.bgm) {
      this.bgm.muted = this.muted;
      this.bgm.volume = this.volume * (this.voice ? .09 : .37);
    }
  }

  setVolume(ratio: number) {
    this.volume = Math.min(1, Math.max(0, ratio));
    this.balance();
  }

  async start(track: B) {
    if (typeof window === "undefined" || this.muted) return false;
    if (!this.bgm || track !== this.track) {
      this.bgm?.pause();
      this.track = track;
      this.bgm = new Audio(assetPath(this.tracks[track].src));
      this.bgm.loop = true;
      this.bgm.preload = "auto";
      this.balance();
    }
    const current = this.bgm;
    if (current.paused === false) return true;
    try {
      await current.play();
      return this.bgm === current && !this.muted;
    } catch {
      return false;
    }
  }

  playSfx(id: S) {
    if (this.muted || typeof window === "undefined") return;
    // A stone slider can emit dozens of changes during one swipe.
    if (this.effects.size >= 6) {
      const oldest = this.effects.values().next().value;
      if (oldest) { oldest.pause(); this.effects.delete(oldest); }
    }
    const audio = new Audio(assetPath(this.sounds[id].src));
    audio.volume = .7;
    this.effects.add(audio);
    const release = () => this.effects.delete(audio);
    audio.onended = audio.onerror = release;
    void audio.play().catch(release);
  }

  async speak(src: string | undefined, onStart: () => void, onEnd: () => void, onError: () => void, onComplete?: () => void) {
    this.stopVoice();
    if (!src || this.muted || typeof window === "undefined") {
      onError();
      return false;
    }
    const audio = new Audio(assetPath(src));
    this.voice = audio;
    this.voiceEnd = onEnd;
    const finish = (callback: () => void) => {
      if (this.voice !== audio) return;
      this.voice = null;
      this.voiceEnd = null;
      this.balance();
      callback();
    };
    // Stop, mute, navigation and autoplay failure must never advance the dialogue.
    audio.onended = () => finish(()=>{ onEnd(); onComplete?.(); });
    audio.onerror = () => finish(onError);
    this.balance();
    try {
      await audio.play();
      if (this.voice !== audio) return false;
      onStart();
      return true;
    } catch {
      finish(onError);
      return false;
    }
  }

  stopVoice(notify = true) {
    const end = this.voiceEnd;
    this.voice?.pause();
    this.voice = null;
    this.voiceEnd = null;
    this.balance();
    if (notify) end?.();
  }

  stopEffects() {
    for (const audio of this.effects) audio.pause();
    this.effects.clear();
  }

  setMuted(value: boolean) {
    this.muted = value;
    if (value) {
      this.stopVoice();
      this.bgm?.pause();
      this.stopEffects();
    }
    this.balance();
  }

  stop() {
    this.stopVoice(false);
    this.bgm?.pause();
    this.bgm = this.track = null;
    this.stopEffects();
  }
}
