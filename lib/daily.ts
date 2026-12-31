import { getDb, logJob, nowIso } from "./db";
import { categoriesForDate, getCategory, kindForCategoryIndex, type CategorySlug } from "./constants";
import { geminiModel } from "./ai/gemini";
import { discoverCurrentTopic, evergreenFallback, proposeEvergreenTopic } from "./ai/current";
import { produceArticle, slugify, usedTopicTitles, type ResearchContext, type TopicRequest } from "./ai/pipeline";
import { sendPushToAll } from "./push";
import { generateCover } from "./cover-gen";

export interface CurrentOverride {
  title: string;
  angle: string;
  facts: string[];
  sourceUrls: string[];
}

export interface DailyOptions {
  now?: Date;
  force?: boolean;
  currentOverride?: CurrentOverride;
  categoriesOverride?: CategorySlug[];
  maxAttempts?: number;
  retryBaseMs?: number;
  /** How many categories are written at the same time. Default 2. */
  concurrency?: number;
}

export interface DailyResult {
  skipped: boolean;
  runDate: string;
  categories: CategorySlug[];
  articleIds: number[];
  slugs: string[];
  message: string;
}

function localParts(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return { y: date.getFullYear(), m: date.getMonth(), d: date.getDate(), key: `${y}-${m}-${d}` };
}

function categoriesForLocalDate(date: Date): CategorySlug[] {
  const { y, m, d } = localParts(date);
  return categoriesForDate(new Date(Date.UTC(y, m, d)));
}

export function hasSuccessfulRun(runDate: string): boolean {
  return Boolean(getDb().prepare("SELECT 1 FROM daily_runs WHERE run_date = ? AND status = 'success' LIMIT 1").get(runDate));
}

function existingForDay(runDate: string, kind: "current" | "evergreen", category: CategorySlug) {
  return getDb()
    .prepare("SELECT id, slug, title FROM articles WHERE topic_key LIKE ? AND category = ? ORDER BY id ASC LIMIT 1")
    .get(`${kind}:${runDate}:%`, category) as { id: number; slug: string; title: string } | undefined;
}

function numberTokens(text: string): string[] {
  const found = text.match(/\b\d[\d.,]*(?:\s?(?:%|percent|million|billion|thousand|km|kilometres|kilometers|miles|years|metres|meters|feet))?/g) ?? [];
  return [...new Set(found.map((n) => n.trim()))];
}

interface CategoryTaskResult {
  category: CategorySlug;
  articleId: number;
  slug: string;
}

/**
 * The daily job publishes one article for every category (fresh or timeless,
 * alternating by day). It is safe to run twice: an existing article for a
 * category and day is skipped, and a retry after a partial failure continues
 * from the categories already published.
 */
export async function runDailyJob(options: DailyOptions = {}): Promise<DailyResult> {
  const now = options.now ?? new Date();
  const runDate = localParts(now).key;
  const db = getDb();
  if (!options.force && hasSuccessfulRun(runDate)) {
    return { skipped: true, runDate, categories: [], articleIds: [], slugs: [], message: `Daily job already completed for ${runDate}.` };
  }

  const categories = options.categoriesOverride ?? categoriesForLocalDate(now);
  const startedAt = nowIso();
  const runInfo = db.prepare("INSERT INTO daily_runs (run_date, status, detail, started_at) VALUES (?, 'running', ?, ?)").run(runDate, `model=${geminiModel()} categories=${categories.join("+")}`, startedAt);
  const runId = Number(runInfo.lastInsertRowid);
  logJob("info", `Daily job started for ${runDate}: ${categories.length} categories (${categories.join(", ")})`, { runId });

  try {
    const usedTitles = usedTopicTitles();
    const results = new Array<CategoryTaskResult | null>(categories.length).fill(null);
    const errors: { category: CategorySlug; message: string }[] = [];

    const runCategory = async (index: number) => {
      const category = categories[index];
      const kind = kindForCategoryIndex(now, index);
      const existing = existingForDay(runDate, kind, category);
      if (existing) {
        results[index] = { category, articleId: existing.id, slug: existing.slug };
        logJob("info", `Article already published for ${category} on ${runDate}; skipping`, existing);
        return;
      }
      const publishedAt = new Date(now.getTime() + index * 1000);
      let topic: TopicRequest;
      let research: ResearchContext | null = null;

      if (kind === "current") {
        if (options.currentOverride && index === 0) {
          const o = options.currentOverride;
          const researchText = o.facts.join("\n");
          topic = {
            title: o.title,
            category,
            angle: o.angle,
            topicKey: `current:${runDate}:${slugify(o.title) || "story"}`,
            kind: "current",
          };
          research = {
            research: researchText,
            sourceUrls: o.sourceUrls,
            allowedNumbers: numberTokens(researchText),
            grounded: true,
          };
          logJob("info", `Using supplied fresh-topic research for current article: "${o.title}"`, { sources: o.sourceUrls.length });
        } else {
          const found = await discoverCurrentTopic(category, [...usedTitles], runDate);
          topic = found.topic;
          research = found.research;
        }
      } else {
        try {
          topic = await proposeEvergreenTopic(category, [...usedTitles], runDate);
        } catch (error) {
          logJob("warn", `Evergreen topic proposal failed for ${category}; using a backup timeless topic`, { error: (error as Error).message });
          const fallback = evergreenFallback(category, [...usedTitles], runDate);
          if (!fallback) throw error;
          topic = fallback;
        }
      }

      const saved = await produceArticle(topic, research, publishedAt);
      usedTitles.push(topic.title);
      // Generate the cover image via Cloudflare before the article is shared/pushed.
      try {
        const ok = await generateCover(saved.slug, topic.title, category);
        logJob(ok ? "info" : "warn", ok ? `Cover generated for ${saved.slug}` : `Cover generation skipped/failed for ${saved.slug}`);
      } catch (error) {
        logJob("warn", `Cover generation failed for ${saved.slug}: ${(error as Error).message}`);
      }
      results[index] = { category, articleId: saved.articleId, slug: saved.slug };
      logJob("info", `Daily ${kind} article ready for ${category}: "${topic.title}"`, { articleId: saved.articleId, slug: saved.slug });
    };

    const concurrency = Math.max(1, Math.min(options.concurrency ?? 2, categories.length));
    let next = 0;
    const worker = async () => {
      while (next < categories.length) {
        const index = next++;
        const category = categories[index];
        try {
          await runCategory(index);
        } catch (error) {
          const message = (error as Error)?.message || String(error);
          errors.push({ category, message });
          logJob("error", `Daily article failed for ${category} on ${runDate}: ${message}`, { runId });
        }
      }
    };
    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    const done = results.filter((r): r is CategoryTaskResult => Boolean(r));
    const articleIds = done.map((r) => r.articleId);
    const slugs = done.map((r) => r.slug);

    if (errors.length > 0) {
      const detail = `categories=${categories.join("+")} articles=${articleIds.join(",")} failed=${errors.map((e) => `${e.category}: ${e.message}`).join(" | ")}`.slice(0, 800);
      db.prepare("UPDATE daily_runs SET status = 'failed', detail = ?, finished_at = ? WHERE id = ?").run(detail, nowIso(), runId);
      logJob("error", `Daily job incomplete for ${runDate}: ${errors.length} of ${categories.length} categories failed`, { runId, errors });
      throw new Error(`Daily job failed for ${errors.length} categories: ${errors.map((e) => `${e.category} (${e.message})`).join("; ")}`);
    }

    const detail = `categories=${categories.join("+")} articles=${articleIds.join(",")} slugs=${slugs.join(",")} model=${geminiModel()}`;
    db.prepare("UPDATE daily_runs SET status = 'success', detail = ?, finished_at = ? WHERE id = ?").run(detail, nowIso(), runId);
    logJob("info", `Daily job finished for ${runDate}`, { articleIds, slugs });
    try {
      const pushResult = await sendPushToAll({
        title: "CurioRead: new stories today",
        body: `Fresh reads in ${categories.map((c) => getCategory(c)?.name ?? c).join(", ")}.`,
        url: "/",
      });
      logJob("info", "Push notification result", pushResult);
    } catch (error) {
      logJob("warn", "Push notification failed", { error: (error as Error).message });
    }
    return {
      skipped: false,
      runDate,
      categories,
      articleIds,
      slugs,
      message: `Published ${articleIds.length} articles for ${runDate}: one in each of ${categories.map((c) => getCategory(c)?.name ?? c).join(", ")}.`,
    };
  } catch (error) {
    const message = (error as Error)?.message || String(error);
    const current = db.prepare("SELECT status FROM daily_runs WHERE id = ?").get(runId) as { status: string } | undefined;
    if (current && current.status === "running") {
      db.prepare("UPDATE daily_runs SET status = 'failed', detail = ?, finished_at = ? WHERE id = ?").run(message.slice(0, 800), nowIso(), runId);
    }
    logJob("error", `Daily job failed for ${runDate}: ${message}`, { runId });
    throw error;
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Runs the daily job with retries (used by the scheduler and the CLI). */
export async function runDailyWithRetries(options: DailyOptions = {}): Promise<DailyResult> {
  const attempts = Math.max(1, options.maxAttempts ?? 3);
  const base = options.retryBaseMs ?? 60_000;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await runDailyJob(options);
    } catch (error) {
      lastError = error;
      const message = (error as Error)?.message || String(error);
      logJob("error", `Daily job attempt ${attempt}/${attempts} failed: ${message}`);
      if (attempt < attempts) {
        const wait = base * attempt;
        logJob("info", `Retrying daily job in ${Math.round(wait / 1000)}s`, { attempt: attempt + 1 });
        await sleep(wait);
      }
    }
  }
  throw lastError;
}
