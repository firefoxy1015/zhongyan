import { CHAPTER_ONE_SAVE_KEY, parseChapterOneSession } from "./chapter-one/save.ts";
import { loadSoloSave, markChapterOneComplete, createFreshChapterTwoSave } from "./chapter-two/save.ts";
import { loadStorySave, unlockStoryChapterForTesting } from "./story-chapters/save.ts";
import { SOLO_CHAPTER_IDS, type SoloChapterId } from "./story-chapters/types.ts";
import { storyChapterSpec } from "./story-chapters/canon.ts";
import { gameParams, gamePath, portable } from "./delivery.ts";

export const JOURNEY_KEY = "zhongyan:journey:v1";
const SETTINGS_KEY = "zhongyan:preferences:v1";

export const CHAPTER_NUMERALS = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一"];
export function chapterName(id: SoloChapterId) {
  return id === 1 ? "说谎者" : id === 2 ? "四面杀机" : storyChapterSpec(id).title;
}
export function chapterLabel(id: SoloChapterId) {
  return `第${CHAPTER_NUMERALS[id]}章`;
}

export const SETTINGS_DEFAULTS = { muted: false, quietMotion: false, autoVoice: true, largeText: false, musicVolume: 85 };
export type Preferences = typeof SETTINGS_DEFAULTS;

export function readPreferences(): Preferences {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "{}");
    const settings = { ...SETTINGS_DEFAULTS };
    for (const key of Object.keys(settings) as Array<keyof Preferences>) {
      if (key === "musicVolume") {
        if (Number.isFinite(raw?.musicVolume)) settings.musicVolume = Math.min(100, Math.max(0, raw.musicVolume));
      } else if (typeof raw?.[key] === "boolean") settings[key] = raw[key];
    }
    return settings;
  } catch {
    return { ...SETTINGS_DEFAULTS };
  }
}

export function writePreferences(settings: Preferences) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // The controls still apply in memory when device storage is not available.
  }
}

export function preferStillness() {
  return document.documentElement.dataset.motion === "reduced" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function trialActive() {
  return typeof window !== "undefined" && gameParams().get("trial") === "1";
}

export type JourneyStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;
// A quota error can be thrown by setItem even when reading window.localStorage
// succeeds. Never let the temporary test book fall through to the real one.
export function guardedBook(open: () => JourneyStore, onFailure: () => void): JourneyStore & { flush(): boolean } {
  const pending = new Map<string, string | null>();
  const write = (key: string, value: string | null) => {
    try {
      if (value === null) open().removeItem(key);
      else open().setItem(key, value);
      pending.delete(key);
    } catch {
      pending.set(key, value);
      onFailure();
    }
  };
  return {
    getItem(key) {
      if (pending.has(key)) return pending.get(key) ?? null;
      try { return open().getItem(key); }
      catch { onFailure(); return null; }
    },
    setItem: write,
    removeItem: key => write(key, null),
    flush() {
      try {
        const storage = open();
        storage.getItem(JOURNEY_KEY);
        for (const [key, value] of pending) {
          if (value === null) storage.removeItem(key);
          else storage.setItem(key, value);
          pending.delete(key);
        }
        return true;
      } catch {
        onFailure();
        return false;
      }
    },
  };
}

const unavailable = new Set<boolean>();
const books = [false,true].map(trial => guardedBook(
  () => trial ? window.sessionStorage : window.localStorage,
  () => {
    if (unavailable.has(trial) || typeof window === "undefined") return;
    unavailable.add(trial);
    window.dispatchEvent(new Event("zhongyan:storage-warning"));
  },
));

export function gameStorage(trial = trialActive()) {
  return books[Number(trial)];
}

export function saveUnavailable(trial = trialActive()) {
  return unavailable.has(trial);
}

export function retrySave(trial = trialActive()) {
  if (!gameStorage(trial).flush()) return false;
  if (unavailable.delete(trial)) window.dispatchEvent(new Event("zhongyan:storage-restored"));
  return true;
}

export function chapterPath(chapter: SoloChapterId, fresh = false, trial = trialActive()) {
  const params = new URLSearchParams();
  if (fresh) params.set("fresh", "1");
  if (trial) params.set("trial", "1");
  return gamePath(`/chapter/${chapter}${params.size ? "?" + params : ""}`);
}

export function takeFreshRequest() {
  const params = gameParams();
  if (params.get("fresh") !== "1") return false;
  params.delete("fresh");
  const {pathname, hash} = window.location;
  const query = params.size ? "?" + params : "";
  const target = portable() ? hash.split("?")[0] + query : pathname + query + hash;
  window.history.replaceState(window.history.state, "", target);
  return true;
}

export function prepareTestChapter(storage: JourneyStore, id: SoloChapterId) {
  if (id === 2) {
    markChapterOneComplete(storage);
    createFreshChapterTwoSave(storage);
  } else if (id > 2) {
    unlockStoryChapterForTesting(storage, id as Exclude<SoloChapterId, 1 | 2>);
  }
}

export function rememberChapter(storage: JourneyStore, chapter: SoloChapterId) {
  if (storage.getItem(JOURNEY_KEY) !== String(chapter)) storage.setItem(JOURNEY_KEY, String(chapter));
}

export function readJourney(storage: JourneyStore) {
  const book = loadStorySave(storage);
  const two = loadSoloSave(storage);
  let one: ReturnType<typeof parseChapterOneSession> = null;
  try {
    one = parseChapterOneSession(JSON.parse(storage.getItem(CHAPTER_ONE_SAVE_KEY) ?? "null"));
  } catch { /* Old or damaged first chapter session. */ }
  const unlocked = SOLO_CHAPTER_IDS.filter(id => SOLO_CHAPTER_IDS.every(previous =>
    previous >= id || book?.completedChapters.includes(previous)));
  const completed = (book?.completedChapters ?? []).filter(id => unlocked.includes(id));
  const ongoing = unlocked.filter(id => {
    if (id === 1) return one && one.state.status.kind !== "complete" && one.state.cardRevealed;
    const saved = id === 2 ? two?.chapterTwo : book?.chapters[id];
    return saved && saved.status.kind !== "complete";
  });
  const pointer = Number(storage.getItem(JOURNEY_KEY)) as SoloChapterId;
  const latest = [
    { id: 1 as const, at: one?.updatedAt },
    { id: 2 as const, at: two?.updatedAt },
    { id: book?.activeChapter ?? 1, at: book?.updatedAt },
  ].sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "")).find(item => ongoing.includes(item.id));
  const resume = ongoing.includes(pointer) ? pointer : latest?.id ?? ongoing.at(-1)
    ?? unlocked.find(id => !completed.includes(id)) ?? 11;
  const status = resume === 1 ? one?.state : resume === 2 ? two?.chapterTwo : book?.chapters[resume];
  return {
    resume, unlocked, completed, ongoing,
    started: ongoing.length > 0 || completed.length > 0,
    finished: completed.length === SOLO_CHAPTER_IDS.length && !ongoing.length,
    inDanger: status?.status.kind === "death",
  };
}
