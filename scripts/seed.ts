import fs from "node:fs";
import path from "node:path";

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

loadEnv();

const { SEED_TOPICS } = await import("../lib/ai/topics");
const { getDb } = await import("../lib/db");
const { produceArticle, seedTopicToRequest, topicUsed } = await import("../lib/ai/pipeline");
const { hasGeminiKey, geminiModel } = await import("../lib/ai/gemini");

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}

const limit = Number(arg("limit") ?? SEED_TOPICS.length);
const category = arg("category");
const concurrency = Math.max(1, Math.min(4, Number(arg("concurrency") ?? 2)));
const onlyKey = arg("key");

if (!hasGeminiKey()) {
  console.error("GEMINI_API_KEY is missing. Add it to .env before seeding.");
  process.exit(1);
}

getDb();

const queue = SEED_TOPICS.map((topic, index) => ({ topic, index }))
  .filter(({ topic }) => (category ? topic.category === category : true))
  .filter(({ topic }) => (onlyKey ? topic.key === onlyKey : true))
  .filter(({ topic }) => !topicUsed(topic.key))
  .slice(0, Number.isFinite(limit) && limit > 0 ? limit : SEED_TOPICS.length);

if (queue.length === 0) {
  console.log("Seed: nothing to do. All selected topics already exist.");
  process.exit(0);
}

console.log(`CurioRead seed: ${queue.length} article(s), model=${geminiModel()}, concurrency=${concurrency}`);
const failures: { key: string; title: string; error: string }[] = [];
let done = 0;
const startedAt = Date.now();

async function worker(workerId: number) {
  while (queue.length) {
    const item = queue.shift();
    if (!item) return;
    const { topic, index } = item;
    // Spread seed publication dates over the last ~12 days so the archive has a natural timeline.
    const hoursAgo = (SEED_TOPICS.length - index) * 6 + 4;
    const publishedAt = new Date(Date.now() - hoursAgo * 3_600_000);
    const t0 = Date.now();
    try {
      const saved = await produceArticle(seedTopicToRequest(topic), null, publishedAt);
      done += 1;
      console.log(`[seed ${done}/${done + queue.length}] worker ${workerId} ok "${topic.title}" -> /article/${saved.slug} (${Math.round((Date.now() - t0) / 1000)}s)`);
    } catch (error) {
      const message = (error as Error)?.message || String(error);
      failures.push({ key: topic.key, title: topic.title, error: message });
      done += 1;
      console.error(`[seed ${done}/${done + queue.length}] worker ${workerId} FAILED "${topic.title}": ${message.slice(0, 500)}`);
    }
  }
}

await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, (_, i) => worker(i + 1)));

const total = (getDb().prepare("SELECT COUNT(*) AS n FROM articles").get() as { n: number }).n;
console.log(`Seed finished in ${Math.round((Date.now() - startedAt) / 1000)}s. Articles in database: ${total}. Failures: ${failures.length}.`);
if (failures.length) {
  for (const f of failures) console.error(`- ${f.key}: ${f.error.slice(0, 300)}`);
  process.exitCode = 1;
}
