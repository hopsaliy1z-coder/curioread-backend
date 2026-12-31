import { NextResponse } from "next/server";
import { dayKey, getDb, nowIso } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { normalizeLevel } from "@/lib/levels";

export const runtime = "nodejs";

interface GuestHistory {
  slug?: string;
  saved?: boolean;
  lastLevel?: string;
  position?: number;
  progress?: number;
  completed?: boolean;
  firstReadAt?: string;
  lastReadAt?: string;
}
interface GuestWord {
  wordKey?: string;
  status?: string;
  note?: string;
  sourceSlug?: string | null;
  savedAt?: string;
}
interface MergeBody {
  history?: GuestHistory[];
  words?: GuestWord[];
  dailySeconds?: number;
}

function clamp(value: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function isoOr(value: unknown, fallback: string): string {
  const d = new Date(String(value ?? ""));
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
}

/** Carries guest reading progress, saved words, and today's reading time into a new account. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  try {
    const body = (await req.json()) as MergeBody;
    const history = Array.isArray(body.history) ? body.history.slice(0, 500) : [];
    const words = Array.isArray(body.words) ? body.words.slice(0, 1000) : [];
    const dailySeconds = Math.round(clamp(body.dailySeconds, 0, 86_400));
    const db = getDb();
    const now = nowIso();
    let importedArticles = 0;
    let importedWords = 0;

    const findArticle = db.prepare("SELECT id FROM articles WHERE slug = ?");
    const findEntry = db.prepare("SELECT * FROM user_articles WHERE user_id = ? AND article_id = ?");
    const insertEntry = db.prepare(
      `INSERT INTO user_articles (user_id, article_id, saved, saved_at, last_level, position, progress, completed, first_read_at, last_read_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const updateEntry = db.prepare(
      `UPDATE user_articles SET saved = ?, saved_at = ?, last_level = ?, position = ?, progress = ?, completed = ?, first_read_at = ?, last_read_at = ?
       WHERE user_id = ? AND article_id = ?`,
    );

    const findWord = db.prepare("SELECT id FROM words WHERE word_key = ?");
    const findSaved = db.prepare("SELECT id, note FROM user_words WHERE user_id = ? AND word_id = ?");
    const insertSaved = db.prepare(
      `INSERT INTO user_words (user_id, word_id, status, note, source_article_id, saved_at, updated_at, due_at, interval_days, repetitions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
    );

    const tx = db.transaction(() => {
      for (const h of history) {
        if (!h || typeof h.slug !== "string") continue;
        const article = findArticle.get(h.slug) as { id: number } | undefined;
        if (!article) continue;
        const old = findEntry.get(user.id, article.id) as
          | { saved: number; saved_at: string | null; last_level: string; position: number; progress: number; completed: number; first_read_at: string; last_read_at: string }
          | undefined;
        const localFirst = isoOr(h.firstReadAt, now);
        const localLast = isoOr(h.lastReadAt, now);
        const localProgress = clamp(h.progress, 0, 1);
        const localPosition = clamp(h.position, 0, 100);
        const localLevel = normalizeLevel(h.lastLevel);
        if (!old) {
          const completed = !!h.completed || localProgress >= 0.92;
          const progress = completed ? Math.max(localProgress, 0.92) : localProgress;
          insertEntry.run(
            user.id,
            article.id,
            h.saved ? 1 : 0,
            h.saved ? localLast : null,
            localLevel,
            localPosition,
            progress,
            completed ? 1 : 0,
            localFirst,
            localLast,
          );
        } else {
          const localIsNewer = localLast > old.last_read_at;
          const progress = clamp(Math.max(old.progress, localProgress), 0, 1);
          const completed = !!(old.completed || h.completed || progress >= 0.92);
          const first = localFirst < old.first_read_at ? localFirst : old.first_read_at;
          const last = localLast > old.last_read_at ? localLast : old.last_read_at;
          const saved = !!(old.saved || h.saved);
          updateEntry.run(
            saved ? 1 : 0,
            saved ? old.saved_at ?? localLast : null,
            localIsNewer ? localLevel : old.last_level,
            localIsNewer ? localPosition : old.position,
            completed ? Math.max(progress, 0.92) : progress,
            completed ? 1 : 0,
            first,
            last,
            user.id,
            article.id,
          );
        }
        importedArticles += 1;
      }

      for (const w of words) {
        if (!w || typeof w.wordKey !== "string") continue;
        const word = findWord.get(w.wordKey) as { id: number } | undefined;
        if (!word) continue;
        let sourceArticleId: number | null = null;
        if (w.sourceSlug) {
          const src = findArticle.get(w.sourceSlug) as { id: number } | undefined;
          sourceArticleId = src?.id ?? null;
        }
        const status = w.status === "learning" || w.status === "known" ? w.status : "new";
        const note = typeof w.note === "string" ? w.note.slice(0, 500) : "";
        const savedAt = isoOr(w.savedAt, now);
        const existing = findSaved.get(user.id, word.id) as { id: number; note: string } | undefined;
        if (!existing) {
          insertSaved.run(user.id, word.id, status, note, sourceArticleId, savedAt, now, now);
          importedWords += 1;
        } else if (!existing.note && note) {
          db.prepare("UPDATE user_words SET note = ?, updated_at = ? WHERE id = ?").run(note, now, existing.id);
        }
      }

      if (dailySeconds > 0) {
        db.prepare("INSERT INTO reading_sessions (user_id, article_id, seconds, day, created_at) VALUES (?, NULL, ?, ?, ?)").run(
          user.id,
          dailySeconds,
          dayKey(),
          now,
        );
      }
    });
    tx();
    return NextResponse.json({ ok: true, imported: { articles: importedArticles, words: importedWords, seconds: dailySeconds } });
  } catch (error) {
    console.error("merge error", error);
    return NextResponse.json({ error: "Could not carry over guest progress." }, { status: 500 });
  }
}
