import fs from "node:fs";
import path from "node:path";
import type { CategorySlug } from "../lib/constants";
import type { TopicRequest } from "../lib/ai/pipeline";

/** Publishes archive articles from data/archive-topics.json until every category reaches the target count. Resumable. */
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
const { hasGeminiKey, geminiModel } = await import("../lib/ai/gemini");
const { CATEGORY_SLUGS } = await import("../lib/constants");
const { produceArticle, slugify } = await import("../lib/ai/pipeline");

if (!hasGeminiKey()) {
  console.error("GEMINI_API_KEY is missing.");
  process.exit(1);
}

const target = Number(arg("target") ?? 30);
const filePath = path.resolve(process.cwd(), arg("file") ?? "data/archive-topics.json");
const onlyCategories = arg("categories")?.split(",").filter(Boolean) as CategorySlug[] | undefined;
const concurrency = Math.max(1, Math.min(3, Number(arg("concurrency") ?? 1)));
const maxArticles = Math.max(0, Number(arg("max") ?? 0));
const sleepMs = Math.max(0, Number(arg("sleep-ms") ?? 1200));

const db = getDb();
type TopicIdea = { title: string; angle: string };
if (!fs.existsSync(filePath)) {
  console.error(`Topic file not found: ${filePath}. Run scripts/plan-archive.ts first.`);
  process.exit(1);
}
const plan: Record<string, TopicIdea[]> = JSON.parse(fs.readFileSync(filePath, "utf8"));

const stop = new Set(["the", "a", "an", "of", "and", "to", "in", "on", "for", "how", "why", "what", "when", "that", "with", "is", "are", "its", "it", "from", "their", "who", "you", "your"]);
function wordsOf(s: string) {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stop.has(w)),
  );
}
function overlap(a: string, b: string): number {
  const x = wordsOf(a);
  const y = wordsOf(b);
  if (!x.size || !y.size) return 0;
  return [...x].filter((w) => y.has(w)).length / Math.min(x.size, y.size);
}

function countCategory(slug: string): number {
  return (db.prepare("SELECT COUNT(*) AS n FROM articles WHERE category = ?").get(slug) as { n: number }).n;
}
function allDbTitles(): string[] {
  return (db.prepare("SELECT title FROM articles").all() as { title: string }[]).map((r) => r.title);
}

type Job = { category: CategorySlug; title: string; angle: string };
const usedTitles = allDbTitles();
const queues = new Map<CategorySlug, Job[]>();
for (const category of CATEGORY_SLUGS) {
  if (onlyCategories && !onlyCategories.includes(category)) continue;
  const have = countCategory(category);
  const deficit = Math.max(0, target - have);
  const jobs: Job[] = [];
  for (const idea of plan[category] ?? []) {
    if (jobs.length >= deficit + 3) break;
    if (usedTitles.some((t) => overlap(t, idea.title) >= 0.6)) continue;
    if (jobs.some((j) => overlap(j.title, idea.title) >= 0.6)) continue;
    const key = `evergreen:archive:${slugify(idea.title)}`;
    if (db.prepare("SELECT 1 FROM articles WHERE topic_key = ?").get(key)) continue;
    jobs.push({ category, title: idea.title, angle: idea.angle });
    usedTitles.push(idea.title);
  }
  queues.set(category, jobs);
  console.log(`Fill ${category}: have ${have}, deficit ${deficit}, queued ${jobs.length}`);
}

// Round-robin queue so every category moves forward together.
const queue: Job[] = [];
{
  const cats = [...queues.keys()];
  let added = true;
  while (added) {
    added = false;
    for (const cat of cats) {
      const item = queues.get(cat)!.shift();
      if (item) {
        queue.push(item);
        added = true;
      }
    }
  }
}

const totalPlanned = queue.length;
const runQueue = maxArticles > 0 ? queue.slice(0, maxArticles) : queue;
console.log(`CurioRead archive fill: ${runQueue.length} article(s) to write, model=${geminiModel()}, concurrency=${concurrency}`);
if (runQueue.length === 0) {
  console.log("Nothing to write. All categories meet the target or the topic pool is empty (run plan-archive.ts).");
  process.exit(0);
}

// Spread archive articles over past days so today's set and the daily job stay untouched.
const baseTime = Date.UTC(2026, 11, 29, 20, 0, 0);
let serial = Math.max(0, allDbTitles().length - 60);
const startedAt = Date.now();
const failures: { title: string; category: string; error: string }[] = [];
let done = 0;
const workerCount = Math.min(concurrency, runQueue.length);
const inFlight = new Map<CategorySlug, number>();

async function worker(workerId: number) {
  while (runQueue.length) {
    const job = runQueue.shift();
    if (!job) return;
    const flying = inFlight.get(job.category) ?? 0;
    if (countCategory(job.category) + flying >= target) continue;
    inFlight.set(job.category, flying + 1);
    const n = serial++;
    const publishedAt = new Date(baseTime - n * 3 * 3_600_000 - CATEGORY_SLUGS.indexOf(job.category) * 6 * 60_000);
    const topic: TopicRequest = {
      title: job.title,
      category: job.category,
      angle: job.angle,
      topicKey: `evergreen:archive:${slugify(job.title)}`,
      kind: "evergreen",
    };
    const t0 = Date.now();
    try {
      const saved = await produceArticle(topic, null, publishedAt);
      done += 1;
      console.log(`[fill ${done}/${done + runQueue.length}] w${workerId} ok ${job.category}: "${job.title}" -> /article/${saved.slug} (${Math.round((Date.now() - t0) / 1000)}s)`);
      fs.writeFileSync(path.join(process.cwd(), "data", "archive-fill-state.json"), JSON.stringify({ updatedAt: new Date().toISOString(), done, failures, counts: Object.fromEntries(CATEGORY_SLUGS.map((c) => [c, countCategory(c)])) }, null, 2));
    } catch (error) {
      const message = (error as Error)?.message || String(error);
      failures.push({ title: job.title, category: job.category, error: message });
      done += 1;
      console.error(`[fill ${done}/${done + runQueue.length}] w${workerId} FAILED ${job.category}: "${job.title}": ${message.slice(0, 400)}`);
      logJob("error", `Archive fill failed for ${job.category}: "${job.title}"`, { error: message.slice(0, 500) });
    } finally {
      inFlight.set(job.category, Math.max(0, (inFlight.get(job.category) ?? 1) - 1));
    }
    if (runQueue.length && sleepMs > 0) await new Promise((r) => setTimeout(r, sleepMs));
  }
}

await Promise.all(Array.from({ length: workerCount }, (_, i) => worker(i + 1)));

const counts = Object.fromEntries(CATEGORY_SLUGS.map((c) => [c, countCategory(c)]));
console.log(`Archive fill finished in ${Math.round((Date.now() - startedAt) / 1000)}s. Failures: ${failures.length}.`);
console.table(counts);
const short = (onlyCategories ?? [...CATEGORY_SLUGS]).filter((c) => (counts[c] ?? 0) < target);
if (short.length) {
  console.log(`Below target (${target}): ${short.join(", ")}`);
  process.exitCode = 1;
}
if (failures.length) {
  for (const f of failures) console.error(`- ${f.category}: ${f.title}: ${f.error.slice(0, 200)}`);
  process.exitCode = 1;
}
