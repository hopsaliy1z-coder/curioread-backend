import { getDb, nowIso, logJob } from "../db";
import { LEVELS, type CategorySlug, type Level } from "../constants";
import { countWords, ensureParagraphs, minWordsForReadingMinutes, readingMinutes } from "../levels";
import { geminiGenerate, extractJson } from "./gemini";
import type { SeedTopic } from "./topics";

export interface TopicRequest {
  title: string;
  category: CategorySlug;
  angle: string;
  topicKey: string;
  kind: "seed" | "current" | "evergreen";
}

export interface ResearchContext {
  /** Text of the web research, used to ground facts and verify numbers. */
  research: string;
  sourceUrls: string[];
  /** Numbers the article may use (years, statistics, etc.). */
  allowedNumbers?: string[];
  /** true when Google Search grounding returned the research. */
  grounded: boolean;
}

export interface GeneratedVocab {
  word: string;
  definitions: Record<string, string>;
  example: string;
}

export interface GeneratedQuiz {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface GeneratedDraft {
  title: string;
  summary: string;
  versions: Record<Level, string>;
  vocab: GeneratedVocab[];
  quiz: GeneratedQuiz[];
}

export interface QualityReport {
  ok: boolean;
  checks: { name: string; ok: boolean; detail: string }[];
  issues: string[];
}

const MIN_WORDS: Record<Level, number> = { A1: 120, A2: 130, B1: 140, B2: 150, C1: 155, C2: 165 };
const MAX_WORDS: Record<Level, number> = { A1: 340, A2: 350, B1: 360, B2: 370, C1: 380, C2: 390 };
const TARGET_WORDS: Record<Level, string> = {
  A1: "195–225 words",
  A2: "200–230 words",
  B1: "205–235 words",
  B2: "210–240 words",
  C1: "215–245 words",
  C2: "220–250 words",
};

/** Lower bound of the target range, used by the length-repair step. */
const TARGET_MIN: Record<Level, number> = { A1: 195, A2: 200, B1: 205, B2: 210, C1: 215, C2: 220 };

/** Levels whose word count or reading time falls outside the accepted range. */
function failingLevels(draft: GeneratedDraft): Level[] {
  return LEVELS.filter((l) => {
    const text = draft.versions[l] ?? "";
    const n = countWords(text);
    const mins = readingMinutes(text, l);
    return n < MIN_WORDS[l] || n > MAX_WORDS[l] || mins < 4 || mins > 9;
  });
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/g, "");
}

export function normalizeWordKey(word: string): string {
  return word.trim().toLowerCase().replace(/[^a-z' -]/g, "").replace(/\s+/g, " ");
}

function cleanText(value: unknown): string {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\*\*|__/g, "")
    .trim();
}

export function normalizeDraft(raw: unknown): GeneratedDraft {
  const obj = (raw ?? {}) as Record<string, unknown>;
  const rawVersions = (obj.versions ?? {}) as Record<string, unknown>;
  const versions = {} as Record<Level, string>;
  for (const level of LEVELS) {
    const value = rawVersions[level];
    versions[level] = ensureParagraphs(cleanText(Array.isArray(value) ? value.join("\n\n") : value), level);
  }

  const rawVocab = Array.isArray(obj.vocab) ? obj.vocab : [];
  const vocab: GeneratedVocab[] = [];
  const seenWords = new Set<string>();
  for (const item of rawVocab) {
    const v = (item ?? {}) as Record<string, unknown>;
    const word = cleanText(v.word).replace(/^["'\s]+|["'\s.]+$/g, "").slice(0, 40);
    const key = normalizeWordKey(word);
    if (!key || seenWords.has(key) || !/^[a-zA-Z][a-zA-Z' -]*$/.test(word)) continue;
    seenWords.add(key);
    const rawDefs = (v.definitions ?? {}) as Record<string, unknown>;
    const definitions: Record<string, string> = {};
    for (const keyName of ["A1", "A2", "B1", "B2", "C1"]) {
      const def = cleanText(rawDefs[keyName] ?? rawDefs[keyName.toLowerCase()]);
      if (def) definitions[keyName] = def;
    }
    const example = cleanText(v.example);
    if (Object.keys(definitions).length === 5 && example) vocab.push({ word, definitions, example });
  }

  const rawQuiz = Array.isArray(obj.quiz) ? obj.quiz : [];
  const quiz: GeneratedQuiz[] = [];
  for (const item of rawQuiz) {
    const q = (item ?? {}) as Record<string, unknown>;
    const question = cleanText(q.question);
    const options = (Array.isArray(q.options) ? q.options : []).map((o) => cleanText(o)).filter(Boolean);
    const answerIndex = Number(q.answerIndex ?? q.answer_index ?? -1);
    const explanation = cleanText(q.explanation);
    if (question && options.length >= 2 && Number.isInteger(answerIndex) && answerIndex >= 0 && answerIndex < options.length) {
      quiz.push({ question, options, answerIndex, explanation });
    }
  }

  return {
    title: cleanText(obj.title),
    summary: cleanText(obj.summary),
    versions,
    vocab,
    quiz,
  };
}

const LEVEL_STYLE: Record<Level, string> = {
  A1: "Present simple and a few past simple sentences. Short sentences (5–10 words). Only the most common 500 English words. Explain any necessary new word in plain terms.",
  A2: "Simple past, present, and future. Sentences of 8–14 words. Common everyday vocabulary. Clear, friendly, and concrete.",
  B1: "Natural connected prose. A mix of past, present, and future tenses. Some useful new words explained by context. Sentences up to about 18 words.",
  B2: "Richer vocabulary and varied sentence structure. Some passive voice and relative clauses. Keep the ideas clear and lively.",
  C1: "Nuanced, precise, and idiomatic. Varied paragraph openings and complex sentences where they help rhythm. Do not become dense or academic.",
  C2: "Full, mature command of English: elegant, precise, and natural. Vivid but never showy. Dense ideas in graceful sentences.",
};

function buildArticlePrompt(topic: TopicRequest, research: ResearchContext | null, previousIssues: string[] = []): string {
  const categoryName = topic.category.charAt(0).toUpperCase() + topic.category.slice(1);
  const isCurrent = topic.kind === "current";
  return `You are the senior staff writer for CurioRead, a reading site for English learners who love to discover things. Write one complete, original article package.

## The assignment
- Category: ${categoryName}
- Working title: ${topic.title}
- Angle: ${topic.angle}
- Article type: ${isCurrent ? "CURRENT AFFAIRS (based on fresh web research)" : "EVERGREEN (timeless, based on well-established knowledge)"}

${isCurrent && research ? `## Research notes (use these facts; do not invent facts or numbers that are not supported here)
${research.research}

Source URLs:
${research.sourceUrls.map((u) => `- ${u}`).join("\n")}

Rules for this current article: use only facts, names, and numbers supported by the research notes. You may explain background knowledge, but any specific number, date, record, or statistic must come from the notes. Do not copy sentences from the sources. Write completely original prose. Prefer the most interesting and reliable details.` : `Use only well-established, accurate knowledge. Avoid shaky statistics. If you mention a number, keep it simple and correct. Do not write a fake news hook or pretend something is breaking news.`}

## What to write
HARD LENGTH RULE: This must be a full, developed article, not a short brief. Every level version needs 5 full paragraphs of roughly 42–55 words each, at least 200 words (C1 and C2: at least 220 words). Count the words before you answer. A version that is too short fails review and must be rewritten.

1. **title**: A specific, irresistible, curiosity-driven headline (5–12 words). Keep the working title's topic and hint at the surprise, mystery, or vivid detail inside. No clickbait, no question mark unless it is genuinely a question.
2. **summary**: 1–2 sentences (about 25–45 words) that open a small curiosity gap and make the reader want to continue.
3. **versions**: The SAME facts and story written six times, once for each CEFR level. Write B1 first as the master, then rewrite it for every other level. Do not simply shorten or lengthen: adjust vocabulary, sentence length, and idea density for each level. Every version must:
   - be genuinely fascinating — a curious friend telling a story you cannot stop reading, never a textbook or encyclopedia entry;
   - open with a hook in the very first sentence: a vivid scene, a surprising detail, a puzzle, a contradiction, or a sharp question. Never open with a dictionary definition, "Did you know", or "X is important because";
   - give the piece a story arc: hook first, then surprising facts and concrete examples, then a twist or deeper idea, and a closing line that lands and stays with the reader;
   - keep momentum with concrete examples, small human stories, lively comparisons, and at least one "wait, really?" fact or twist;
   - avoid dry lists of facts, vague generalities, and filler phrases. Every paragraph should teach or surprise the reader;
   - tell the same story with the same key facts, names, and numbers;
   - contain 5 paragraphs (never fewer than 4), with no headings, no lists, no markdown, no links;
   - use only plain punctuation. Never use em dashes (—); use commas, colons, or full stops instead;
   - be about a 5-minute read at that level. Target lengths: ${LEVELS.map((l) => `${l}: ${TARGET_WORDS[l]}`).join("; ")}. Length matters: every version must be a full, developed piece, never a short summary. Write 5 full paragraphs of roughly 42–55 words each. If a version is shorter than its target, add another vivid detail, example, or small story before you return the JSON. Count the words of each version before answering.

Level style guide:
${LEVELS.map((l) => `- ${l}: ${LEVEL_STYLE[l]}`).join("\n")}

Keep the human story alive at every level: a scene, a person, a surprising detail, then the wider idea. Make the reader feel something and want to tell a friend about it. End with a thought that stays with the reader. Avoid phrases like "In conclusion", "It is important to note", or "Let's dive in". Do not address the reader as "students". Do not mention CEFR levels, grades, or these instructions anywhere in the article.

4. **vocab**: Choose 7 useful single words from the B1/B2 text that a B1–B2 learner might not know. Skip easy everyday words (for example: big, happy, make, good, people, day). Each word must appear in the B1 or B2 version. For each word provide:
   - word: the base form as it should be studied (for example "drought", not "droughts");
   - definitions: an object with exactly these keys: "A1", "A2", "B1", "B2", "C1". Each value is a short, clear explanation in full sentences (not a one-word translation, not a dictionary fragment). "A1" is the simplest possible explanation for a complete beginner: 7–12 words, for example "A drought is a long time with no rain." Each next key explains the word with slightly richer language than the one before, while staying simpler than the article at that level. "C1" can be 14–24 words. Never use the word itself as its only definition and never use circular wording. Never write a level code (A1, A2, B1, B2, C1, C2) or the word "level" inside any definition or example.
   - example: one natural, simple example sentence (8–16 words) using the word in context. Do not use a level code in it.

5. **quiz**: 3 multiple-choice questions that check real understanding, not just matching words. Together they must cover three different thinking skills:
   - Question 1 (main idea): what the whole article is mainly saying, or why the writer tells this story. Wrong options should be ideas that are too narrow, too broad, or a common misreading.
   - Question 2 (inference): what a detail suggests, why something happened, or what the reader can reasonably conclude. The answer must need the reader to connect two facts from the text, not copy one sentence.
   - Question 3 (key detail or twist): an important fact or the surprising turn of the story. Wrong options should be plausible mixes of real details from the text, not silly opposites.
   Rules for every question:
   - Phrase the question in fresh words. Do not copy a sentence from the article and turn it into a question.
   - All 4 options must be complete phrases of similar length and grammar, and all must sound believable to someone who skimmed the article. No joke options, no obvious filler, and no option that is true but does not answer the question.
   - Exactly one option is clearly correct, and the answer must be supported by every level version.
   - Every question ends with a question mark and is not a yes/no question. The correct answers must sit in different positions (for example 1, 3, 0), not all at the same index. answerIndex is 0-based (0 = first option).
   - Keep the English simple enough for A2 readers, but keep the ideas thoughtful. Never use "All of the above", "None of the above", or "Both A and B".
   - explanation: one or two sentences that say why the correct answer is right and, when helpful, why the most tempting wrong option is wrong. Explain the idea directly instead of writing "The text states that".

${previousIssues.length ? `## Fix these problems from the previous draft
${previousIssues.map((i) => `- ${i}`).join("\n")}` : ""}

## Output format
Return ONLY a valid JSON object with exactly this shape (no markdown fences, no commentary):
{
  "title": "...",
  "summary": "...",
  "versions": { "A1": "...", "A2": "...", "B1": "...", "B2": "...", "C1": "...", "C2": "..." },
  "vocab": [
    { "word": "...", "definitions": { "A1": "...", "A2": "...", "B1": "...", "B2": "...", "C1": "..." }, "example": "..." }
  ],
  "quiz": [
    { "question": "...", "options": ["...", "...", "...", "..."], "answerIndex": 0, "explanation": "..." }
  ]
}
Use straight double quotes for JSON. Use apostrophes normally inside strings.`;
}

function levelWordInDefs(def: string): boolean {
  return /\b(A1|A2|B1|B2|C1|C2)\b/.test(def) || /\blevel\b/i.test(def) || /^[\w' -]+$/.test(def.trim());
}

function extractNumbers(text: string): string[] {
  const found = text.match(/\b\d[\d.,]*(?:\s?(?:%|percent|million|billion|thousand|km|kilometres|kilometers|miles|years|metres|meters|feet))?/g) ?? [];
  return [...new Set(found.map((n) => n.trim()))];
}

/** Quality rules for the comprehension quiz. Shared with the generated-article check and the quiz rewrite script. */
export function quizIssues(quiz: GeneratedQuiz[]): string[] {
  const issues: string[] = [];
  if (quiz.length !== 3) issues.push(`There must be exactly 3 quiz questions (found ${quiz.length}).`);
  const banned = /\b(all of the above|none of the above|both a and b|neither of the above)\b/i;
  const yesNo = (q: string) => /^(is|are|was|were|do|does|did|can|could|should|would|will|has|have|had)\b/i.test(q) && !/\b(which|what|why|how|who|where|when)\b/i.test(q);
  const seen = new Set<string>();
  for (const q of quiz) {
    const shortQ = q.question.slice(0, 70);
    const key = q.question.toLowerCase().replace(/[^a-z ]/g, "").trim();
    if (seen.has(key)) issues.push(`Quiz questions must be different: "${shortQ}"`);
    seen.add(key);
    if (!q.question.trim().endsWith("?")) issues.push(`Quiz question must end with a question mark: "${shortQ}"`);
    if (yesNo(q.question)) issues.push(`Quiz question must not be a yes/no question: "${shortQ}"`);
    if (banned.test(q.question) || q.options.some((o) => banned.test(o))) issues.push(`Quiz question "${shortQ}" uses a banned option phrase.`);
    if (q.options.length !== 4) issues.push(`Quiz question "${shortQ}" needs exactly 4 options.`);
    const normalized = q.options.map((o) => o.trim().toLowerCase());
    if (new Set(normalized).size !== normalized.length) issues.push(`Quiz options must all be different for "${shortQ}".`);
    if (q.answerIndex < 0 || q.answerIndex >= q.options.length) issues.push(`Quiz answerIndex is out of range for "${shortQ}".`);
    if (q.options.some((o) => countWords(o) < 2)) issues.push(`Quiz options must be complete phrases, not one-word fillers, for "${shortQ}".`);
    if (countWords(q.explanation) < 7) issues.push(`Quiz explanations must explain why the answer is right (at least 7 words) for "${shortQ}".`);
  }
  if (quiz.length >= 2 && new Set(quiz.map((q) => q.answerIndex)).size < 2) issues.push("Spread the correct answers across different option positions (not all the same index).");
  return issues;
}

/** Programmatic quality checks that run before any article is published. */
export function checkQuality(
  draft: GeneratedDraft,
  options: { kind: TopicRequest["kind"]; research?: ResearchContext | null; usedTitles?: string[] },
): QualityReport {
  const checks: QualityReport["checks"] = [];
  const issues: string[] = [];
  const add = (name: string, ok: boolean, detail: string, issue?: string) => {
    checks.push({ name, ok, detail });
    if (!ok && issue) issues.push(issue);
  };

  const allLevels = LEVELS.every((l) => countWords(draft.versions[l] ?? "") > 0);
  add("All six levels present", allLevels, LEVELS.map((l) => `${l}:${countWords(draft.versions[l] ?? "")}w`).join(" "), "One or more of the six level versions is missing.");

  const badLengths = LEVELS.filter((l) => {
    const n = countWords(draft.versions[l] ?? "");
    const mins = readingMinutes(draft.versions[l] ?? "", l);
    return n < MIN_WORDS[l] || n > MAX_WORDS[l] || mins < 4 || mins > 9;
  });
  const lengthsInRange = badLengths.length === 0;
  add(
    "Roughly 5-minute length at every level",
    lengthsInRange,
    LEVELS.map((l) => `${l}:${readingMinutes(draft.versions[l] ?? "", l)}min`).join(" "),
    `Rewrite these levels to fit the target: ${badLengths.map((l) => `${l} (${countWords(draft.versions[l] ?? "")} words, target ${TARGET_WORDS[l]})`).join(", ")}. Add another paragraph or vivid detail to each listed version.`,
  );

  const titleOk = draft.title.length >= 5 && draft.title.length <= 120;
  const summaryOk = countWords(draft.summary) >= 15 && countWords(draft.summary) <= 70;
  add("Title and summary", titleOk && summaryOk, `title ${draft.title.length} chars, summary ${countWords(draft.summary)} words`, "Write a title of 5–12 words and a 25–45 word summary.");

  const allBodies = LEVELS.map((l) => draft.versions[l] ?? "").join("\n\n");
  const placeholders = /(TODO|lorem ipsum|\[[^\]]*\]|as an AI|language model|CEFR|level [ABC][12])/i.test(`${draft.title}\n${draft.summary}\n${allBodies}`);
  const markdown = /(^|\n)#{1,6} |\*\*|```|\[[^\]]+\]\([^)]+\)/.test(allBodies);
  const doubleSpaces = /[^\n] {2,}/.test(allBodies) || /\s+[,.;:]/.test(allBodies);
  const spellingClean = !placeholders && !markdown && !doubleSpaces && !/—/.test(allBodies);
  add("Spelling, formatting, and consistency", spellingClean, placeholders ? "placeholder or meta text found" : markdown ? "markdown found" : doubleSpaces ? "spacing issue" : /—/.test(allBodies) ? "em dash found" : "clean", "Remove markdown, placeholders, em dashes, or meta language (levels/CEFR), and fix spacing.");

  const vocabOk = draft.vocab.length >= 5 && draft.vocab.length <= 12;
  const badVocab = draft.vocab.filter((v) => {
    const keys = ["A1", "A2", "B1", "B2", "C1"];
    return keys.some((k) => !v.definitions[k] || v.definitions[k].split(/\s+/).length < 5 || levelWordInDefs(v.definitions[k])) || v.example.split(/\s+/).length < 5 || levelWordInDefs(v.example);
  });
  const wordSet = new Set(draft.vocab.map((v) => normalizeWordKey(v.word)));
  const vocabInText = draft.vocab.filter((v) => {
    const stem = normalizeWordKey(v.word).slice(0, Math.max(4, normalizeWordKey(v.word).length - 2));
    return new RegExp(`\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i").test(allBodies);
  });
  const vocabPass = vocabOk && badVocab.length === 0 && wordSet.size >= 5 && vocabInText.length >= Math.max(4, draft.vocab.length - 1);
  add(
    "Vocabulary dictionary",
    vocabPass,
    `${draft.vocab.length} words, ${badVocab.length} weak entries, ${vocabInText.length} appear in the text`,
    `Fix the vocab list: include 7 useful words that appear in the B1/B2 text. Each needs five non-empty, non-circular definitions (never a one-word translation, never a level code or the word "level") and a full example sentence.${badVocab.length ? ` Weak entries: ${badVocab.map((v) => v.word).join(", ")}.` : ""}`,
  );

  const quizProblems = quizIssues(draft.quiz);
  add("Comprehension quiz", quizProblems.length === 0, `${draft.quiz.length} questions, ${quizProblems.length} issue(s)`, `Fix the quiz: ${quizProblems.join(" ")}`);

  // Topic repetition: compare title content words with previously used titles.
  const stop = new Set(["the", "a", "an", "of", "and", "to", "in", "on", "for", "how", "why", "what", "when", "that", "with", "is", "are", "its", "it"]);
  const wordsOf = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !stop.has(w)));
  const newWords = wordsOf(draft.title);
  const overlap = (options.usedTitles ?? []).reduce((max, t) => {
    const old = wordsOf(t);
    if (!old.size || !newWords.size) return max;
    const common = [...newWords].filter((w) => old.has(w)).length;
    return Math.max(max, common / Math.min(old.size, newWords.size));
  }, 0);
  add("No repeated topic", overlap < 0.75, `highest title overlap ${(overlap * 100).toFixed(0)}%`, "This topic repeats an earlier article. Choose a clearly different topic.");

  if (options.kind === "current" && options.research) {
    const researchText = `${options.research.research}\n${options.research.sourceUrls.join(" ")}`.toLowerCase();
    const allowed = new Set((options.research.allowedNumbers ?? []).map((n) => n.toLowerCase()));
    const articleNumbers = extractNumbers(allBodies);
    const unsupported = articleNumbers.filter((n) => {
      const bare = n.replace(/[.,]$/, "");
      const digits = bare.replace(/[^\d]/g, "");
      if (digits.length <= 2 && !/%|percent/.test(bare)) return false; // small counts such as "3 species" are hard to verify but low risk
      if (allowed.has(bare.toLowerCase()) || allowed.has(digits)) return false;
      if (researchText.includes(bare.toLowerCase()) || researchText.includes(digits)) return false;
      return true;
    });
    add(
      "No unsupported facts or numbers (current article)",
      unsupported.length === 0,
      unsupported.length ? `unsupported: ${unsupported.slice(0, 8).join(", ")}` : `${articleNumbers.length} numbers checked against research`,
      `These numbers are not supported by the research notes: ${unsupported.join(", ")}. Remove them or replace them with figures that appear in the research notes.`,
    );
  } else if (options.kind === "current" && !options.research) {
    add("No unsupported facts or numbers (current article)", false, "no research notes available", "Current articles need web research notes.");
  }

  return { ok: issues.length === 0, checks, issues };
}

function dbTitleOverlap(title: string, excludeKey: string): number {
  const rows = getDb().prepare("SELECT title FROM articles WHERE topic_key != ?").all(excludeKey) as { title: string }[];
  const stop = new Set(["the", "a", "an", "of", "and", "to", "in", "on", "for", "how", "why", "what", "when", "that", "with", "is", "are", "its", "it"]);
  const wordsOf = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !stop.has(w)));
  const newWords = wordsOf(title);
  if (!newWords.size) return 0;
  return rows.reduce((max, r) => {
    const old = wordsOf(r.title);
    if (!old.size) return max;
    const common = [...newWords].filter((w) => old.has(w)).length;
    return Math.max(max, common / Math.min(old.size, newWords.size));
  }, 0);
}

/** Rewrites only the short or long level versions of a draft, keeping the same story and facts. */
async function repairLengths(topic: TopicRequest, draft: GeneratedDraft): Promise<GeneratedDraft> {
  let current = draft;
  for (let round = 1; round <= 2; round++) {
    const bad = failingLevels(current);
    if (bad.length === 0) return current;
    const listed = bad
      .map((l) => {
        const words = countWords(current.versions[l] ?? "");
        return `- ${l}: ${words} words. Needs at least ${Math.max(MIN_WORDS[l], minWordsForReadingMinutes(l, 4), TARGET_MIN[l])} words; aim for ${TARGET_WORDS[l]}.`;
      })
      .join("\n");
    const prompt = `You are an editor at CurioRead, a reading site for English learners. The article draft below is good, but some level versions are too short to be a full 5-minute read.

Topic: ${topic.title}
Category: ${topic.category}

Versions that need work:
${listed}

Rewrite ONLY these versions: ${bad.join(", ")}. Rules:
- Write 5 full paragraphs for each listed version, each paragraph about 42–55 words. Count the words before you answer.
- Make them richer and more vivid, not padded: add concrete details, a small scene, a human detail, a lively comparison, or a twist that fits the facts already in the version. Do not invent new statistics, dates, or names.
- Keep the same story, facts, and key numbers as the current version. Keep the same style guide for each level (${bad.map((l) => `${l}: ${LEVEL_STYLE[l]}`).join(" | ")}).
- Plain text only: no headings, lists, markdown, links, or em dashes. End with a line that lands.
- Do not write level codes or instructions inside the text.

Current versions to rewrite:
${bad.map((l) => `### ${l} (${countWords(current.versions[l] ?? "")} words)\n${current.versions[l]}`).join("\n\n")}

Return ONLY valid JSON in this shape, with just the rewritten levels:
{ "versions": { ${bad.map((l) => `"${l}": "..."`).join(", ")} } }`;
    try {
      const res = await geminiGenerate({ prompt, json: true, temperature: 0.75, maxOutputTokens: 14000, attempts: 3, timeoutMs: 180_000 });
      const obj = extractJson<{ versions?: Record<string, unknown> }>(res.text);
      const rawVersions = obj.versions ?? {};
      for (const l of bad) {
        const text = typeof rawVersions[l] === "string" ? cleanText(rawVersions[l]) : "";
        if (text && countWords(text) > countWords(current.versions[l] ?? "")) {
          current = { ...current, versions: { ...current.versions, [l]: ensureParagraphs(text, l) } };
        }
      }
    } catch (error) {
      logJob("warn", `Length repair failed for \"${topic.title}\"`, { error: (error as Error).message.slice(0, 300) });
      break;
    }
  }
  return current;
}

/** Generates a full article package with retries. Throws when quality still fails. */
export async function generateArticle(
  topic: TopicRequest,
  research: ResearchContext | null,
  options: { maxAttempts?: number; temperature?: number } = {},
): Promise<{ draft: GeneratedDraft; quality: QualityReport; model: string }> {
  const maxAttempts = options.maxAttempts ?? 3;
  let issues: string[] = [];
  let lastQuality: QualityReport | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const prompt = buildArticlePrompt(topic, research, issues);
    const promptForAttempt = attempt === 1 ? prompt : `${prompt}\n\nThis is attempt ${attempt}. Follow every length and format rule carefully.`;
    const useSearch = topic.kind === "current" && !!research;
    let result;
    try {
      result = await geminiGenerate({
        prompt: promptForAttempt,
        json: true,
        useSearch,
        temperature: options.temperature ?? 0.8,
        maxOutputTokens: 16000,
        attempts: 4,
      });
    } catch (error) {
      // Search grounding quota can be unavailable on a key. Fall back to writing from the research notes.
      if (useSearch) {
        logJob("warn", `Grounded writing failed for "${topic.title}"; retrying without the search tool and using research notes`, {
          error: (error as Error).message,
        });
        result = await geminiGenerate({ prompt: promptForAttempt, json: true, useSearch: false, temperature: options.temperature ?? 0.8, maxOutputTokens: 16000, attempts: 4 });
      } else {
        throw error;
      }
    }
    let draft: GeneratedDraft;
    try {
      draft = normalizeDraft(extractJson(result.text));
    } catch (error) {
      lastQuality = { ok: false, checks: [], issues: ["The reply was not valid JSON."] };
      issues = ["Your previous reply was not valid JSON. Return only the JSON object with the exact shape requested."];
      logJob("warn", `Invalid JSON for "${topic.title}" (attempt ${attempt})`, { error: (error as Error).message, finishReason: result.finishReason });
      continue;
    }
    const usedTitles = (getDb().prepare("SELECT title FROM articles WHERE topic_key != ?").all(topic.topicKey) as { title: string }[]).map((r) => r.title);
    let quality = checkQuality(draft, { kind: topic.kind, research, usedTitles });
    const failing = quality.checks.filter((c) => !c.ok);
    if (!quality.ok && failing.length === 1 && failing[0].name === "Roughly 5-minute length at every level") {
      const repaired = await repairLengths(topic, draft);
      if (repaired !== draft) {
        draft = repaired;
        quality = checkQuality(draft, { kind: topic.kind, research, usedTitles });
      }
    }
    if (!quality.ok && dbTitleOverlap(draft.title, topic.topicKey) >= 0.75) {
      quality.issues.push("This topic repeats an earlier article. Choose a clearly different topic.");
      quality.ok = false;
    }
    lastQuality = quality;
    issues = quality.issues;
    if (quality.ok) return { draft, quality, model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite" };
    logJob("warn", `Quality check failed for "${topic.title}" (attempt ${attempt}/${maxAttempts})`, { issues });
  }
  const detail = lastQuality?.issues.join(" | ") || "unknown quality failure";
  throw new Error(`Article "${topic.title}" failed quality checks after ${maxAttempts} attempts: ${detail}`);
}

export interface SaveResult {
  articleId: number;
  slug: string;
  created: boolean;
}

/** Saves a generated draft and all related rows in one transaction. */
export function saveGeneratedArticle(
  topic: TopicRequest,
  draft: GeneratedDraft,
  quality: QualityReport,
  research: ResearchContext | null,
  publishedAt = new Date(),
): SaveResult {
  const db = getDb();
  const existing = db.prepare("SELECT id, slug FROM articles WHERE topic_key = ?").get(topic.topicKey) as { id: number; slug: string } | undefined;
  if (existing) return { articleId: existing.id, slug: existing.slug, created: false };

  const baseSlug = slugify(draft.title) || slugify(topic.title) || "article";
  let slug = baseSlug;
  const taken = db.prepare("SELECT 1 FROM articles WHERE slug = ?");
  for (let n = 2; taken.get(slug); n++) slug = `${baseSlug}-${n}`;

  const seed = [...slug].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 9973, 7);
  const b1Minutes = readingMinutes(draft.versions.B1, "B1");
  const totalWords = countWords(draft.versions.B1);

  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO articles (slug, title, summary, category, kind, topic_key, source_urls, cover_seed, reading_minutes, word_count, quality, published_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        slug,
        draft.title,
        draft.summary,
        topic.category,
        topic.kind,
        topic.topicKey,
        JSON.stringify(research?.sourceUrls ?? []),
        seed,
        b1Minutes,
        totalWords,
        JSON.stringify({ ok: quality.ok, checks: quality.checks, model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite" }),
        publishedAt.toISOString(),
        nowIso(),
      );
    const articleId = Number(info.lastInsertRowid);

    const insertVersion = db.prepare("INSERT INTO article_versions (article_id, level, body, word_count, reading_minutes) VALUES (?, ?, ?, ?, ?)");
    for (const level of LEVELS) {
      const body = draft.versions[level];
      insertVersion.run(articleId, level, body, countWords(body), readingMinutes(body, level));
    }

    const findWord = db.prepare("SELECT id FROM words WHERE word_key = ?");
    const insertWord = db.prepare("INSERT OR IGNORE INTO words (word_key, word, definitions, example, created_at) VALUES (?, ?, ?, ?, ?)");
    const linkWord = db.prepare("INSERT OR IGNORE INTO article_words (article_id, word_id, position) VALUES (?, ?, ?)");
    draft.vocab.forEach((v, index) => {
      const key = normalizeWordKey(v.word);
      // Keep the first saved explanation for a word so it stays consistent across articles.
      insertWord.run(key, v.word.trim(), JSON.stringify(v.definitions), v.example, nowIso());
      const row = findWord.get(key) as { id: number };
      linkWord.run(articleId, row.id, index);
    });

    const insertQuiz = db.prepare("INSERT INTO quizzes (article_id, position, question, options, answer_index, explanation) VALUES (?, ?, ?, ?, ?, ?)");
    draft.quiz.forEach((q, index) => insertQuiz.run(articleId, index, q.question, JSON.stringify(q.options), q.answerIndex, q.explanation));
    return articleId;
  });

  const articleId = tx();
  return { articleId, slug, created: true };
}

/** End-to-end: generate, check, and publish one article. */
export async function produceArticle(
  topic: TopicRequest,
  research: ResearchContext | null,
  publishedAt = new Date(),
): Promise<SaveResult> {
  const { draft, quality } = await generateArticle(topic, research);
  const saved = saveGeneratedArticle(topic, draft, quality, research, publishedAt);
  logJob("info", saved.created ? `Published "${draft.title}" (${topic.kind}, ${topic.category}, ${saved.slug})` : `Skipped existing topic "${topic.title}"`, {
    articleId: saved.articleId,
    quality: quality.checks.map((c) => ({ name: c.name, ok: c.ok })),
  });
  return saved;
}

export function topicUsed(topicKey: string): boolean {
  return Boolean(getDb().prepare("SELECT 1 FROM articles WHERE topic_key = ?").get(topicKey));
}

export function usedTopicTitles(): string[] {
  return (getDb().prepare("SELECT title FROM articles ORDER BY id").all() as { title: string }[]).map((r) => r.title);
}

export function seedTopicToRequest(topic: SeedTopic): TopicRequest {
  return { title: topic.title, category: topic.category, angle: topic.angle, topicKey: topic.key, kind: "seed" };
}
