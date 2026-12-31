import { LEVEL_ROTATION, LEVELS, type Level } from "./constants";

export type DefinitionMap = Record<string, string>;

/**
 * Definition a reader sees at a given reading level.
 * A1 gets the simplest wording; every other level gets the wording written
 * one level below it (A2 -> A1 wording, B1 -> A2 wording, ...).
 * The level label itself is never shown in a word card.
 */
export function definitionForReader(definitions: DefinitionMap, readerLevel: Level): string {
  const key = LEVEL_ROTATION[readerLevel] ?? "A1";
  return definitions[key] ?? definitions.A1 ?? Object.values(definitions)[0] ?? "";
}

/** Average reading speed (words per minute) for learners at each level. */
const WORDS_PER_MINUTE: Record<Level, number> = {
  A1: 40,
  A2: 42,
  B1: 44,
  B2: 46,
  C1: 48,
  C2: 50,
};

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function readingMinutes(text: string, level: Level): number {
  const words = countWords(text);
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE[level]));
}

/** Minimum words needed so that readingMinutes(...) reports at least the given number of minutes. */
export function minWordsForReadingMinutes(level: Level, minutes: number): number {
  return Math.ceil((minutes - 0.5) * WORDS_PER_MINUTE[level]);
}

export function formatMinutes(minutes: number): string {
  const rounded = Math.max(1, Math.round(minutes));
  return `${rounded} min read`;
}

/**
 * Makes sure a version has calm, readable paragraphs. If the model returned one
 * block of text, split it at sentence boundaries into 3-5 short paragraphs.
 * Existing paragraph breaks are kept exactly as written.
 */
export function ensureParagraphs(text: string, _level?: Level): string {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  const existing = normalized
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (existing.length >= 2) return existing.join("\n\n");
  const flat = normalized.replace(/\s*\n\s*/g, " ").replace(/[ \t]{2,}/g, " ").trim();
  if (!flat) return "";
  const words = countWords(flat);
  let target = words < 220 ? 3 : words < 340 ? 4 : words < 460 ? 5 : 6;
  // Protect common abbreviations from being treated as sentence ends.
  const protectedText = flat.replace(/\b(Dr|Mr|Mrs|Ms|Prof|St|Mt|vs|etc|Jr|Sr|No|Vol|pp|e\.g|i\.e|U\.S|U\.K)\./gi, (m) => `${m.slice(0, -1)}§`);
  const sentences = protectedText
    .split(/(?<=[.!?]["”’]?)\s+(?=[A-Z0-9"“'(])/)
    .map((s) => s.replace(/§/g, ".").trim())
    .filter(Boolean);
  if (sentences.length < 4) return flat;
  target = Math.min(target, Math.max(1, Math.floor(sentences.length / 2)));
  if (target <= 1) return flat;
  const base = Math.floor(sentences.length / target);
  const extra = sentences.length % target;
  const paragraphs: string[] = [];
  let index = 0;
  for (let g = 0; g < target; g++) {
    const size = base + (g < extra ? 1 : 0);
    const chunk = sentences.slice(index, index + size).join(" ");
    if (chunk) paragraphs.push(chunk);
    index += size;
  }
  return paragraphs.join("\n\n");
}

export function isLevel(value: unknown): value is Level {
  return typeof value === "string" && (LEVELS as readonly string[]).includes(value);
}

export function normalizeLevel(value: unknown, fallback: Level = "B1"): Level {
  return isLevel(value) ? value : fallback;
}
