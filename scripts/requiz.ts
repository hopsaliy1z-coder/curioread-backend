import fs from "node:fs";
import path from "node:path";
import type { GeneratedQuiz } from "../lib/ai/pipeline";

/** Rewrites the comprehension quiz for existing articles with deeper, better-written questions. Resumable. */
function loadEnv() {
  const envPath = path.join(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    try {
      process.loadEnvFile(envPath);
    } catch (error) {
      console.warn("Could not load .env:", (error as Error).message);
    }
  }
}

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}

loadEnv();

const { getDb, logJob } = await import("../lib/db");
const { geminiGenerate, extractJson, hasGeminiKey } = await import("../lib/ai/gemini");
const { normalizeDraft, quizIssues } = await import("../lib/ai/pipeline");

if (!hasGeminiKey()) {
  console.error("GEMINI_API_KEY is missing.");
  process.exit(1);
}

const statePath = path.resolve(process.cwd(), arg("state") ?? "data/requiz-state.json");
const before = Number(arg("before") ?? 0);
const idsArg = arg("ids");
const category = arg("category");
const limit = Math.max(0, Number(arg("limit") ?? 0));
const retryFailed = process.argv.includes("--retry-failed");

const db = getDb();
type State = { done: number[]; failed: { id: number; error: string }[] };
const state: State = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, "utf8")) : { done: [], failed: [] };
const doneSet = new Set(state.done);
const failedSet = new Set(state.failed.map((f) => f.id));

let rows = db.prepare("SELECT id, title, category, summary FROM articles ORDER BY id").all() as { id: number; title: string; category: string; summary: string }[];
if (before > 0) rows = rows.filter((r) => r.id < before);
if (idsArg) {
  const ids = new Set<number>();
  for (const part of idsArg.split(",")) {
    const [a, b] = part.split("-").map(Number);
    if (b) for (let i = a; i <= b; i++) ids.add(i);
    else ids.add(a);
  }
  rows = rows.filter((r) => ids.has(r.id));
}
if (category) rows = rows.filter((r) => r.category === category);
rows = rows.filter((r) => !doneSet.has(r.id) && (retryFailed || !failedSet.has(r.id)));
if (limit > 0) rows = rows.slice(0, limit);

console.log(`Requiz: ${rows.length} article(s) to update (${doneSet.size} already done).`);
if (rows.length === 0) process.exit(0);

function saveState() {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
}

const startedAt = Date.now();
let ok = 0;
const concurrency = Math.max(1, Math.min(3, Number(arg("concurrency") ?? 1)));
async function processRow(row: { id: number; title: string; category: string; summary: string }) {
  const b1 = db.prepare("SELECT body FROM article_versions WHERE article_id = ? AND level = 'B1'").get(row.id) as { body: string } | undefined;
  if (!b1?.body) {
    console.warn(`Skipping article ${row.id}: no B1 text`);
    return;
  }
  const prompt = `You are the reading-comprehension editor for CurioRead, a reading site for English learners.

Write 3 new multiple-choice quiz questions for this article. They will be shown to readers at every level (A1 to C2), so keep the English simple enough for A2 readers, but make the questions thoughtful and meaningful.

Title: ${row.title}
Summary: ${row.summary}
Article text (B1 level):
${b1.body}

The three questions must cover three different thinking skills:
1. Main idea: what the whole article is mainly saying, or why the writer tells this story. Wrong options should be ideas that are too narrow, too broad, or a common misreading.
2. Inference: what a detail suggests, why something happened, or what the reader can reasonably conclude. The answer must need the reader to connect two facts from the text, not copy one sentence.
3. Key detail or twist: an important fact or the surprising turn of the story. Wrong options should be plausible mixes of real details from the text, not silly opposites.

Rules for every question:
- Phrase the question in fresh words. Do not copy a sentence from the article and turn it into a question.
- All 4 options must be complete phrases of similar length and grammar, and all must sound believable to someone who skimmed the article. No joke options, no obvious filler, and no option that is true but does not answer the question.
- Exactly one option is clearly correct and supported by the article.
- Every question ends with a question mark and is not a yes/no question. The correct answers must sit in different positions (for example 1, 3, 0), not all at the same index. answerIndex is 0-based (0 = first option).
- Never use "All of the above", "None of the above", or "Both A and B".
- explanation: one or two sentences that say why the correct answer is right and, when helpful, why the most tempting wrong option is wrong. Explain the idea directly instead of writing "The text states that".

Return ONLY valid JSON in this shape:
{ "quiz": [ { "question": "...", "options": ["...", "...", "...", "..."], "answerIndex": 0, "explanation": "..." } ] }`;

  let issues: string[] = [];
  let accepted: GeneratedQuiz[] | null = null;
  const t0 = Date.now();
  for (let attempt = 1; attempt <= 3 && !accepted; attempt++) {
    try {
      const res = await geminiGenerate({
        prompt: attempt === 1 ? prompt : `${prompt}\n\n## Fix these problems from the previous draft\n${issues.map((i) => `- ${i}`).join("\n")}`,
        json: true,
        temperature: 0.8,
        maxOutputTokens: 9000,
        attempts: 4,
        timeoutMs: 120_000,
      });
      const parsed = extractJson<unknown>(res.text);
      const obj = (parsed ?? {}) as Record<string, unknown>;
      const rawQuiz = Array.isArray(obj.quiz) ? obj.quiz : Array.isArray(obj.questions) ? obj.questions : Array.isArray(parsed) ? parsed : [];
      const draft = normalizeDraft({ quiz: rawQuiz });
      const quiz = draft.quiz;
      issues = quizIssues(quiz);
      if (quiz.length === 0) {
        issues.unshift("The reply did not contain a valid quiz.");
        console.warn(`  raw reply prefix: ${res.text.slice(0, 260).replace(/\s+/g, " ")}`);
      }
      if (issues.length === 0) accepted = quiz;
      else console.warn(`  article ${row.id} attempt ${attempt} issues: ${issues.join(" ").slice(0, 300)}`);
    } catch (error) {
      issues = [`Request failed: ${(error as Error)?.message || String(error)}`];
      console.warn(`  article ${row.id} attempt ${attempt} error: ${issues[0].slice(0, 200)}`);
    }
  }
  if (!accepted) {
    state.failed = state.failed.filter((f) => f.id !== row.id);
    state.failed.push({ id: row.id, error: issues.join(" ").slice(0, 300) });
    failedSet.add(row.id);
    saveState();
    logJob("error", `Requiz failed for article ${row.id} "${row.title}"`, { issues });
    return;
  }
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM quizzes WHERE article_id = ?").run(row.id);
    const insert = db.prepare("INSERT INTO quizzes (article_id, position, question, options, answer_index, explanation) VALUES (?, ?, ?, ?, ?, ?)");
    accepted!.forEach((q, i) => insert.run(row.id, i, q.question, JSON.stringify(q.options), q.answerIndex, q.explanation));
  });
  tx();
  state.done.push(row.id);
  state.failed = state.failed.filter((f) => f.id !== row.id);
  doneSet.add(row.id);
  ok += 1;
  saveState();
  console.log(`[requiz ${ok}] article ${row.id} ${row.category}: "${row.title}" (${Math.round((Date.now() - t0) / 1000)}s)`);
}

const queue = [...rows];
await Promise.all(
  Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length) {
      const row = queue.shift();
      if (row) await processRow(row);
    }
  }),
);

console.log(`Requiz finished: ${ok} updated, ${state.failed.length} failed, ${Math.round((Date.now() - startedAt) / 1000)}s.`);
if (state.failed.length) {
  console.log(`Failed ids: ${state.failed.map((f) => f.id).join(", ")}`);
  process.exitCode = 1;
}
