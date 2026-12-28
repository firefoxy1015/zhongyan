import { sanitizeChapterOneState } from "./engine.ts";
import type { ChapterOneState } from "./types.ts";

export const CHAPTER_ONE_SAVE_KEY = "zhongyan:chapter-one-session:v1";

export type ChapterOneStorageReader = Pick<Storage, "getItem">;
export type ChapterOneStorageWriter = Pick<Storage, "getItem" | "setItem">;
export type ChapterOneStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface ChapterOneSaveEnvelope {
  version: 1;
  updatedAt: string;
  state: ChapterOneState;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseChapterOneSession(value: unknown): ChapterOneSaveEnvelope | null {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.state)) return null;
  return {
    version: 1,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date(0).toISOString(),
    state: sanitizeChapterOneState(value.state),
  };
}

export function loadChapterOneSession(storage: ChapterOneStorageReader): ChapterOneState | null {
  const raw = storage.getItem(CHAPTER_ONE_SAVE_KEY);
  if (!raw) return null;
  try {
    return parseChapterOneSession(JSON.parse(raw))?.state ?? null;
  } catch {
    return null;
  }
}

export function saveChapterOneSession(
  storage: ChapterOneStorageWriter,
  state: ChapterOneState,
): ChapterOneState {
  const sanitized = sanitizeChapterOneState(state);
  const envelope: ChapterOneSaveEnvelope = {
    version: 1,
    updatedAt: new Date().toISOString(),
    state: sanitized,
  };
  storage.setItem(CHAPTER_ONE_SAVE_KEY, JSON.stringify(envelope));
  return sanitized;
}

export function clearChapterOneSession(storage: Pick<ChapterOneStorage, "removeItem">) {
  storage.removeItem(CHAPTER_ONE_SAVE_KEY);
}
