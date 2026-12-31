import fs from "node:fs";
import path from "node:path";

/** Builds a pool of fresh evergreen topics per category for the archive-fill job. */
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

const { getDb } = await import("../lib/db");
const { geminiGenerate, extractJson, hasGeminiKey } = await import("../lib/ai/gemini");
const { CATEGORIES, CATEGORY_SLUGS } = await import("../lib/constants");
const { slugify } = await import("../lib/ai/pipeline");

if (!hasGeminiKey()) {
  console.error("GEMINI_API_KEY is missing.");
  process.exit(1);
}

const target = Number(arg("target") ?? 30);
const perCall = Math.max(5, Math.min(20, Number(arg("per-call") ?? 16)));
const buffer = Math.max(0, Number(arg("buffer") ?? 3));
const filePath = path.resolve(process.cwd(), arg("file") ?? "data/archive-topics.json");
const onlyCategories = arg("categories")?.split(",").filter(Boolean);

const db = getDb();
type TopicIdea = { title: string; angle: string };
const plan: Record<string, TopicIdea[]> = fs.existsSync(filePath)
  ? JSON.parse(fs.readFileSync(filePath, "utf8"))
  : {};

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

const dbTitlesByCategory = new Map<string, string[]>();
const dbTitlesAll: string[] = [];
for (const cat of CATEGORY_SLUGS) {
  const rows = db.prepare("SELECT title FROM articles WHERE category = ?").all(cat) as { title: string }[];
  dbTitlesByCategory.set(cat, rows.map((r) => r.title));
  dbTitlesAll.push(...rows.map((r) => r.title));
}

function isDuplicate(title: string, category: string): boolean {
  const local = [...(dbTitlesByCategory.get(category) ?? []), ...(plan[category] ?? []).map((t) => t.title)];
  if (local.some((t) => overlap(title, t) >= 0.6)) return true;
  if (dbTitlesAll.some((t) => overlap(title, t) >= 0.72)) return true;
  // Avoid the same archive topic showing up in another category's plan.
  for (const [cat, items] of Object.entries(plan)) {
    if (cat === category) continue;
    if ((items ?? []).some((t) => overlap(title, t.title) >= 0.65)) return true;
  }
  return false;
}

const errors: string[] = [];
for (const category of CATEGORY_SLUGS) {
  if (onlyCategories && !onlyCategories.includes(category)) continue;
  const info = CATEGORIES.find((c) => c.slug === category)!;
  const have = dbTitlesByCategory.get(category)?.length ?? 0;
  plan[category] = plan[category] ?? [];
  const desired = Math.max(0, target + buffer - have);
  console.log(`Plan ${category}: have ${have} articles, ${plan[category].length} planned, need ${desired} planned topics`);

  let guard = 0;
  while (plan[category].length < desired && guard < 6) {
    guard += 1;
    const count = Math.min(perCall, desired - plan[category].length + 2);
    const avoid = [...(dbTitlesByCategory.get(category) ?? []), ...plan[category].map((t) => t.title)];
    const prompt = `You are planning the evergreen archive for CurioRead, a reading site for English learners who love to discover things.

Category: ${info.name} (${info.tagline})
Blurb: ${info.blurb}

Propose ${count} fresh, timeless article topics for this category. Each must be a specific story, discovery, person, place, experiment, invention, natural wonder, or idea, never a vague school-essay theme such as "Why X matters".

Make them genuinely fascinating: a hidden corner of knowledge, a surprising twist, a small human story, a "wait, really?" fact, a vivid scene, or a mystery. Vary the subjects widely across the list so no two topics come from the same narrow sub-area. Each topic needs enough well-established facts for six versions of a 5-minute article (A1 to C2), and must stay true and interesting in ten years.

Do not repeat, or closely echo, any of these existing ${info.name} titles:
${avoid.map((t) => `- ${t}`).join("\n") || "(none yet)"}

Also avoid these titles used in other categories:
${dbTitlesAll.slice(0, 200).map((t) => `- ${t}`).join("\n") || "(none yet)"}

Return ONLY valid JSON in this shape:
{ "topics": [ { "title": "clear, engaging headline (5–12 words)", "angle": "one or two sentences on the story and why it fascinates" } ] }`;

    try {
      const res = await geminiGenerate({ prompt, json: true, temperature: 0.95, maxOutputTokens: 7000, attempts: 5, timeoutMs: 120_000 });
      const parsed = extractJson<{ topics?: { title?: string; angle?: string }[] }>(res.text);
      const ideas = Array.isArray(parsed.topics) ? parsed.topics : [];
      let added = 0;
      for (const idea of ideas) {
        const title = String(idea?.title ?? "").replace(/\s+/g, " ").trim();
        const angle = String(idea?.angle ?? "").replace(/\s+/g, " ").trim();
        if (title.length < 8 || title.length > 110 || !angle) continue;
        if (plan[category].some((t) => t.title.toLowerCase() === title.toLowerCase())) continue;
        if (isDuplicate(title, category)) continue;
        plan[category].push({ title, angle });
        added += 1;
      }
      console.log(`  +${added} topics (${plan[category].length}/${desired})`);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(plan, null, 2));
      if (added === 0) break;
    } catch (error) {
      const message = (error as Error)?.message || String(error);
      console.error(`  planning call failed for ${category}: ${message.slice(0, 300)}`);
      errors.push(`${category}: ${message.slice(0, 200)}`);
      break;
    }
  }
}

fs.mkdirSync(path.dirname(filePath), { recursive: true });
fs.writeFileSync(filePath, JSON.stringify(plan, null, 2));
console.log(`Saved ${filePath}`);
for (const category of CATEGORY_SLUGS) {
  console.log(`  ${category}: ${plan[category]?.length ?? 0} planned topics`);
}
if (errors.length) process.exitCode = 1;
