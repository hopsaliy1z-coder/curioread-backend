import { NextResponse } from "next/server";
import { getDb, nowIso, parseJson } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import type { UserWordDTO } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface WordRow {
  id: number;
  word_id: number;
  word: string;
  word_key: string;
  definitions: string;
  example: string;
  status: string;
  note: string;
  source_article_id: number | null;
  saved_at: string;
  due_at: string;
  interval_days: number;
  repetitions: number;
  source_title: string | null;
  source_slug: string | null;
  source_category: string | null;
}

function wordDtoFromRow(r: WordRow): UserWordDTO {
  return {
    id: r.id,
    wordId: r.word_id,
    word: r.word,
    wordKey: r.word_key,
    definitions: parseJson(r.definitions, {}),
    example: r.example,
    status: r.status === "learning" || r.status === "known" ? r.status : "new",
    note: r.note,
    sourceArticleId: r.source_article_id,
    sourceTitle: r.source_title,
    sourceSlug: r.source_slug,
    sourceCategory: r.source_category,
    savedAt: r.saved_at,
    dueAt: r.due_at,
    intervalDays: r.interval_days,
    repetitions: r.repetitions,
  };
}

const WORD_SELECT = `SELECT uw.id, uw.word_id, w.word, w.word_key, w.definitions, w.example, uw.status, uw.note,
  uw.source_article_id, uw.saved_at, uw.due_at, uw.interval_days, uw.repetitions,
  a.title AS source_title, a.slug AS source_slug, a.category AS source_category
  FROM user_words uw JOIN words w ON w.id = uw.word_id
  LEFT JOIN articles a ON a.id = uw.source_article_id`;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const rows = getDb().prepare(`${WORD_SELECT} WHERE uw.user_id = ? ORDER BY uw.saved_at DESC`).all(user.id) as WordRow[];
  return NextResponse.json({ words: rows.map(wordDtoFromRow) });
}

/** Save a word from an article card. Idempotent: saving the same word twice keeps one entry. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  try {
    const body = (await req.json()) as { wordId?: number; sourceArticleId?: number | null; status?: string; note?: string };
    const wordId = Number(body.wordId);
    if (!Number.isInteger(wordId)) return NextResponse.json({ error: "Invalid word." }, { status: 400 });
    const db = getDb();
    const word = db.prepare("SELECT id FROM words WHERE id = ?").get(wordId);
    if (!word) return NextResponse.json({ error: "Word not found." }, { status: 404 });
    let sourceArticleId: number | null = null;
    if (Number.isInteger(body.sourceArticleId) && db.prepare("SELECT 1 FROM articles WHERE id = ?").get(Number(body.sourceArticleId))) {
      sourceArticleId = Number(body.sourceArticleId);
    }
    const status = body.status === "learning" || body.status === "known" ? body.status : "new";
    const note = typeof body.note === "string" ? body.note.slice(0, 500) : "";
    const existing = db.prepare("SELECT id FROM user_words WHERE user_id = ? AND word_id = ?").get(user.id, wordId) as { id: number } | undefined;
    const now = nowIso();
    if (existing) {
      if (note) db.prepare("UPDATE user_words SET note = ?, updated_at = ? WHERE id = ?").run(note, now, existing.id);
      return NextResponse.json({ ok: true, created: false, id: existing.id });
    }
    const info = db
      .prepare(
        `INSERT INTO user_words (user_id, word_id, status, note, source_article_id, saved_at, updated_at, due_at, interval_days, repetitions)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
      )
      .run(user.id, wordId, status, note, sourceArticleId, now, now, now);
    return NextResponse.json({ ok: true, created: true, id: Number(info.lastInsertRowid) }, { status: 201 });
  } catch (error) {
    console.error("save word error", error);
    return NextResponse.json({ error: "Could not save the word." }, { status: 500 });
  }
}
