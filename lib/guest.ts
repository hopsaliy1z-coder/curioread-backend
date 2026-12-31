"use client";

import type { ArticleDTO, ArticleSummaryDTO, HistoryItemDTO, VocabDTO } from "./types";
import type { CategorySlug, Level as LevelType } from "./constants";

const KEY = "curioread_guest_v1";
const LEVEL_KEY = "curioread_guest_level";
const HINT_KEY = "curioread_hint_mode";
const EVENT = "curioread:guest-change";

export interface GuestWord {
  wordId: number;
  wordKey: string;
  word: string;
  definitions: Record<string, string>;
  example: string;
  status: "new" | "learning" | "known";
  note: string;
  sourceSlug: string | null;
  sourceTitle: string | null;
  sourceCategory: string | null;
  savedAt: string;
}

export interface GuestState {
  history: Record<string, HistoryItemDTO>;
  words: GuestWord[];
  secondsByDay: Record<string, number>;
}

function emptyState(): GuestState {
  return { history: {}, words: [], secondsByDay: {} };
}

function hasStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function localDay(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getGuestState(): GuestState {
  if (!hasStorage()) return emptyState();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<GuestState>;
    return {
      history: parsed.history && typeof parsed.history === "object" ? parsed.history : {},
      words: Array.isArray(parsed.words) ? parsed.words : [],
      secondsByDay: parsed.secondsByDay && typeof parsed.secondsByDay === "object" ? parsed.secondsByDay : {},
    };
  } catch {
    return emptyState();
  }
}

function writeGuestState(state: GuestState) {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage may be full or blocked; guest mode still works for this page.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function onGuestChange(handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function getGuestLevel(): LevelType {
  if (!hasStorage()) return "B1";
  const value = window.localStorage.getItem(LEVEL_KEY);
  return value && ["A1", "A2", "B1", "B2", "C1", "C2"].includes(value) ? (value as LevelType) : "B1";
}

export function setGuestLevel(level: LevelType) {
  if (hasStorage()) window.localStorage.setItem(LEVEL_KEY, level);
}

export function getHintMode(): boolean {
  if (!hasStorage()) return true;
  const value = window.localStorage.getItem(HINT_KEY);
  return value === null ? true : value === "1";
}

export function setHintMode(on: boolean) {
  if (hasStorage()) window.localStorage.setItem(HINT_KEY, on ? "1" : "0");
}

function summaryOf(article: ArticleDTO | ArticleSummaryDTO): ArticleSummaryDTO {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    summary: article.summary,
    category: article.category,
    kind: article.kind,
    coverSeed: article.coverSeed,
    readingMinutes: article.readingMinutes,
    publishedAt: article.publishedAt,
    sourceUrls: article.sourceUrls ?? [],
  };
}

/** Marks an article as opened by a guest and returns the local history entry. */
export function recordGuestOpen(article: ArticleDTO | ArticleSummaryDTO, level: LevelType): HistoryItemDTO {
  const state = getGuestState();
  const now = new Date().toISOString();
  const summary = summaryOf(article);
  const old = state.history[article.slug];
  const entry: HistoryItemDTO = {
    ...summary,
    saved: old?.saved ?? false,
    lastLevel: level,
    position: old?.position ?? 0,
    progress: old?.progress ?? 0,
    completed: old?.completed ?? false,
    firstReadAt: old?.firstReadAt ?? now,
    lastReadAt: now,
  };
  state.history[article.slug] = entry;
  writeGuestState(state);
  return entry;
}

export function updateGuestHistory(
  slug: string,
  patch: Partial<Pick<HistoryItemDTO, "saved" | "lastLevel" | "position" | "progress" | "completed">>,
): HistoryItemDTO | null {
  const state = getGuestState();
  const old = state.history[slug];
  if (!old) return null;
  const now = new Date().toISOString();
  const progress = Math.max(old.progress, patch.progress ?? 0);
  const completed = !!(old.completed || patch.completed || progress >= 0.92);
  const entry: HistoryItemDTO = {
    ...old,
    saved: patch.saved ?? old.saved,
    lastLevel: patch.lastLevel ?? old.lastLevel,
    position: patch.position ?? old.position,
    progress: completed ? Math.max(progress, 0.92) : progress,
    completed,
    lastReadAt: now,
  };
  state.history[slug] = entry;
  writeGuestState(state);
  return entry;
}

export function deleteGuestHistory(slug: string) {
  const state = getGuestState();
  delete state.history[slug];
  writeGuestState(state);
}

export function clearGuestHistory() {
  const state = getGuestState();
  state.history = {};
  writeGuestState(state);
}

export function getGuestHistory(): HistoryItemDTO[] {
  return Object.values(getGuestState().history).sort((a, b) => (a.lastReadAt < b.lastReadAt ? 1 : -1));
}

export function getGuestWords(): GuestWord[] {
  return [...getGuestState().words].sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
}

export function guestHasWord(wordKey: string): boolean {
  return getGuestState().words.some((w) => w.wordKey === wordKey);
}

export function saveGuestWord(vocab: VocabDTO, source: { slug: string; title: string; category: CategorySlug | string }, status: "new" | "learning" | "known" = "new"): boolean {
  const state = getGuestState();
  if (state.words.some((w) => w.wordKey === vocab.wordKey)) return false;
  const word: GuestWord = {
    wordId: vocab.id,
    wordKey: vocab.wordKey,
    word: vocab.word,
    definitions: vocab.definitions,
    example: vocab.example,
    status,
    note: "",
    sourceSlug: source.slug,
    sourceTitle: source.title,
    sourceCategory: String(source.category),
    savedAt: new Date().toISOString(),
  };
  state.words.push(word);
  writeGuestState(state);
  return true;
}

export function updateGuestWord(wordKey: string, patch: Partial<Pick<GuestWord, "status" | "note">>) {
  const state = getGuestState();
  state.words = state.words.map((w) => (w.wordKey === wordKey ? { ...w, ...patch } : w));
  writeGuestState(state);
}

export function deleteGuestWord(wordKey: string) {
  const state = getGuestState();
  state.words = state.words.filter((w) => w.wordKey !== wordKey);
  writeGuestState(state);
}

export function addGuestSeconds(seconds: number) {
  const state = getGuestState();
  const day = localDay();
  state.secondsByDay[day] = (state.secondsByDay[day] ?? 0) + Math.max(0, Math.round(seconds));
  writeGuestState(state);
}

export function guestDailySeconds(): number {
  return getGuestState().secondsByDay[localDay()] ?? 0;
}

export function guestHistoryForMerge() {
  return getGuestHistory().map((h) => ({
    slug: h.slug,
    saved: h.saved,
    lastLevel: h.lastLevel,
    position: h.position,
    progress: h.progress,
    completed: h.completed,
    firstReadAt: h.firstReadAt,
    lastReadAt: h.lastReadAt,
  }));
}

export function guestWordsForMerge() {
  return getGuestWords().map((w) => ({
    wordKey: w.wordKey,
    status: w.status,
    note: w.note,
    sourceSlug: w.sourceSlug,
    savedAt: w.savedAt,
  }));
}

export function clearGuestData() {
  if (!hasStorage()) return;
  window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

export function hasGuestProgress(): boolean {
  const s = getGuestState();
  return Object.keys(s.history).length > 0 || s.words.length > 0 || guestDailySeconds() > 0;
}

