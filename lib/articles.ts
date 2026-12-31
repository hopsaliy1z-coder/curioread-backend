import { getDb, parseJson, dayKey } from "./db";
import { CATEGORIES, LEVELS, getCategory, type CategorySlug, type Level } from "./constants";
import type {
  ArticleDTO,
  ArticleKind,
  ArticleSummaryDTO,
  ArticleVersionDTO,
  HistoryItemDTO,
  HistoryStatsDTO,
  QuizDTO,
  UserStateDTO,
  VocabDTO,
} from "./types";
import { normalizeLevel } from "./levels";

interface ArticleRow {
  id: number;
  slug: string;
  title: string;
  summary: string;
  category: string;
  kind: string;
  topic_key: string;
  source_urls: string;
  cover_seed: number;
  reading_minutes: number;
  word_count: number;
  quality: string;
  published_at: string;
  created_at: string;
}

function summaryFromRow(row: ArticleRow): ArticleSummaryDTO {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    category: row.category as CategorySlug,
    kind: row.kind as ArticleKind,
    coverSeed: row.cover_seed,
    readingMinutes: row.reading_minutes,
    publishedAt: row.published_at,
    sourceUrls: parseJson<string[]>(row.source_urls, []),
  };
}

export function listArticles(options: {
  category?: string;
  kind?: string;
  limit?: number;
  offset?: number;
  excludeIds?: number[];
} = {}): ArticleSummaryDTO[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (options.category) {
    clauses.push("category = ?");
    params.push(options.category);
  }
  if (options.kind) {
    clauses.push("kind = ?");
    params.push(options.kind);
  }
  if (options.excludeIds?.length) {
    clauses.push(`id NOT IN (${options.excludeIds.map(() => "?").join(",")})`);
    params.push(...options.excludeIds);
  }
  const limit = Math.min(Math.max(options.limit ?? 24, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);
  const rows = db
    .prepare(
      `SELECT * FROM articles ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
       ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset) as ArticleRow[];
  return rows.map(summaryFromRow);
}

export function countArticles(category?: string): number {
  const db = getDb();
  const row = category
    ? (db.prepare("SELECT COUNT(*) AS n FROM articles WHERE category = ?").get(category) as { n: number })
    : (db.prepare("SELECT COUNT(*) AS n FROM articles").get() as { n: number });
  return row.n;
}

export function getArticleBySlug(slug: string): ArticleDTO | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM articles WHERE slug = ?").get(slug) as ArticleRow | undefined;
  if (!row) return null;
  const versions = db
    .prepare("SELECT level, body, word_count, reading_minutes FROM article_versions WHERE article_id = ?")
    .all(row.id) as { level: string; body: string; word_count: number; reading_minutes: number }[];
  const versionMap = new Map(versions.map((v) => [v.level, v]));
  const orderedVersions: ArticleVersionDTO[] = LEVELS.filter((l) => versionMap.has(l)).map((level) => {
    const v = versionMap.get(level)!;
    return { level, body: v.body, wordCount: v.word_count, readingMinutes: v.reading_minutes };
  });

  const vocabRows = db
    .prepare(
      `SELECT w.id, w.word, w.word_key, w.definitions, w.example
       FROM article_words aw JOIN words w ON w.id = aw.word_id
       WHERE aw.article_id = ? ORDER BY aw.position ASC, w.id ASC`,
    )
    .all(row.id) as { id: number; word: string; word_key: string; definitions: string; example: string }[];
  const vocab: VocabDTO[] = vocabRows.map((v) => ({
    id: v.id,
    word: v.word,
    wordKey: v.word_key,
    definitions: parseJson(v.definitions, {}),
    example: v.example,
    audioText: v.word,
  }));

  const quiz = db
    .prepare("SELECT id, position, question, options, answer_index, explanation FROM quizzes WHERE article_id = ? ORDER BY position ASC")
    .all(row.id) as { id: number; position: number; question: string; options: string; answer_index: number; explanation: string }[];
  const quizDTO: QuizDTO[] = quiz.map((q) => ({
    id: q.id,
    position: q.position,
    question: q.question,
    options: parseJson<string[]>(q.options, []),
    answerIndex: q.answer_index,
    explanation: q.explanation,
  }));

  return { ...summaryFromRow(row), versions: orderedVersions, vocab, quiz: quizDTO };
}

export function getUserState(userId: number, articleId: number): UserStateDTO | null {
  const db = getDb();
  const row = db
    .prepare("SELECT saved, last_level, position, progress, completed, last_read_at FROM user_articles WHERE user_id = ? AND article_id = ?")
    .get(userId, articleId) as
    | { saved: number; last_level: string; position: number; progress: number; completed: number; last_read_at: string }
    | undefined;
  if (!row) return null;
  return {
    saved: !!row.saved,
    lastLevel: normalizeLevel(row.last_level),
    position: row.position,
    progress: row.progress,
    completed: !!row.completed,
    lastReadAt: row.last_read_at,
  };
}

interface HistoryRow extends ArticleRow {
  saved: number;
  last_level: string;
  position: number;
  progress: number;
  completed: number;
  first_read_at: string;
  last_read_at: string;
}

export function listHistory(userId: number): HistoryItemDTO[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT a.*, ua.saved, ua.last_level, ua.position, ua.progress, ua.completed, ua.first_read_at, ua.last_read_at
       FROM user_articles ua JOIN articles a ON a.id = ua.article_id
       WHERE ua.user_id = ? ORDER BY ua.last_read_at DESC`,
    )
    .all(userId) as HistoryRow[];
  return rows.map((r) => ({
    ...summaryFromRow(r),
    saved: !!r.saved,
    lastLevel: normalizeLevel(r.last_level),
    position: r.position,
    progress: r.progress,
    completed: !!r.completed,
    firstReadAt: r.first_read_at,
    lastReadAt: r.last_read_at,
  }));
}

export function listContinueReading(userId: number, limit = 4): HistoryItemDTO[] {
  return listHistory(userId)
    .filter((h) => !h.completed && h.progress > 0.015)
    .slice(0, limit);
}

export function listSaved(userId: number, limit = 12): HistoryItemDTO[] {
  return listHistory(userId)
    .filter((h) => h.saved)
    .slice(0, limit);
}

function localDay(iso: string): string {
  return dayKey(new Date(iso));
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function computeStats(userId: number, currentLevel: Level): HistoryStatsDTO {
  const db = getDb();
  const history = listHistory(userId);
  const minutesRow = db
    .prepare("SELECT COALESCE(SUM(seconds), 0) AS seconds FROM reading_sessions WHERE user_id = ?")
    .get(userId) as { seconds: number };
  const todayRow = db
    .prepare("SELECT COALESCE(SUM(seconds), 0) AS seconds FROM reading_sessions WHERE user_id = ? AND day = ?")
    .get(userId, dayKey()) as { seconds: number };
  const wordRow = db.prepare("SELECT COUNT(*) AS n FROM user_words WHERE user_id = ?").get(userId) as { n: number };
  const reviewRow = db.prepare("SELECT COUNT(*) AS n FROM flashcard_reviews WHERE user_id = ?").get(userId) as { n: number };

  const counts = new Map<string, number>();
  for (const h of history) counts.set(h.category, (counts.get(h.category) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const topCategory = top
    ? { slug: top[0], name: getCategory(top[0])?.name ?? top[0], count: top[1] }
    : null;

  // A week starts on Monday, local time.
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekday = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - weekday);
  const thisWeek = history.filter((h) => new Date(h.firstReadAt) >= monday).length;

  // Reading days: an opened article or tracked reading time counts.
  const sessionDays = db
    .prepare("SELECT DISTINCT day FROM reading_sessions WHERE user_id = ? AND seconds > 0")
    .all(userId) as { day: string }[];
  const days = new Set<string>(sessionDays.map((s) => s.day));
  for (const h of history) days.add(localDay(h.lastReadAt));
  let streak = 0;
  let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayKey(cursor))) cursor = addDays(cursor, -1);
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  // Level suggestion: the reader keeps finishing texts below their set level.
  const order = [...LEVELS];
  const currentIndex = order.indexOf(currentLevel);
  const lowerCompleted = history.filter((h) => h.completed && order.indexOf(h.lastLevel) < currentIndex);
  const currentCompleted = history.filter((h) => h.completed && order.indexOf(h.lastLevel) === currentIndex);
  let levelSuggestion: HistoryStatsDTO["levelSuggestion"] = null;
  if (currentIndex > 0 && lowerCompleted.length >= 3 && currentCompleted.length === 0) {
    const countsByLevel = new Map<string, number>();
    for (const h of lowerCompleted) countsByLevel.set(h.lastLevel, (countsByLevel.get(h.lastLevel) ?? 0) + 1);
    const best = [...countsByLevel.entries()].sort((a, b) => b[1] - a[1])[0][0] as Level;
    levelSuggestion = {
      level: best,
      message: `You finish articles most often at ${best}. Try making ${best} your default level — you can change it any time.`,
    };
  }

  const categoryCount = counts.size;
  const badges = [
    { id: "first", name: "First Chapter", description: "Open your first article", earned: history.length >= 1, icon: "book" },
    { id: "ten", name: "Bookworm", description: "Read 10 articles", earned: history.length >= 10, icon: "library" },
    { id: "explorer", name: "Explorer", description: "Read from 3 categories", earned: categoryCount >= 3, icon: "compass" },
    { id: "streak7", name: "Week of Wonder", description: "Read 7 days in a row", earned: streak >= 7, icon: "flame" },
    { id: "words25", name: "Word Collector", description: "Save 25 words", earned: wordRow.n >= 25, icon: "sparkles" },
    { id: "review10", name: "Memory Keeper", description: "Review 10 flashcards", earned: reviewRow.n >= 10, icon: "brain" },
  ];

  return {
    articlesRead: history.length,
    completed: history.filter((h) => h.completed).length,
    minutes: Math.round(minutesRow.seconds / 60),
    todayMinutes: Math.round(todayRow.seconds / 60),
    topCategory,
    thisWeek,
    streak,
    totalWords: wordRow.n,
    badges,
    levelSuggestion,
  };
}

export function getTodayArticles(): ArticleSummaryDTO[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM articles WHERE kind != 'seed' ORDER BY published_at DESC, id DESC LIMIT 30")
    .all() as ArticleRow[];
  if (rows.length === 0) return [];
  const today = dayKey();
  const todays = rows.filter((r) => localDay(r.published_at) === today);
  if (todays.length > 0) return todays.map(summaryFromRow);
  // Early in a fresh day, show the latest daily set until the scheduler runs.
  const latestDay = localDay(rows[0].published_at);
  return rows.filter((r) => localDay(r.published_at) === latestDay).map(summaryFromRow);
}

export function categoryCounts(): Record<string, number> {
  const db = getDb();
  const rows = db.prepare("SELECT category, COUNT(*) AS n FROM articles GROUP BY category").all() as { category: string; n: number }[];
  const out: Record<string, number> = {};
  for (const c of CATEGORIES) out[c.slug] = 0;
  for (const r of rows) out[r.category] = r.n;
  return out;
}
