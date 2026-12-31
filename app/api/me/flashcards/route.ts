import { NextResponse } from "next/server";
import { dayKey, getDb, nowIso, parseJson } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { normalizeLevel } from "@/lib/levels";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CardRow {
  id: number;
  word_id: number;
  word: string;
  definitions: string;
  example: string;
  status: string;
  due_at: string;
  repetitions: number;
}

/**
 * Today's flashcard set: due cards first (up to 10), then new/oldest cards to reach at least 5.
 * Definitions are returned in full; the client picks the form that matches the reader's level.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const db = getDb();
  const now = nowIso();
  const due = db
    .prepare(
      `SELECT uw.id, uw.word_id, w.word, w.definitions, w.example, uw.status, uw.due_at, uw.repetitions
       FROM user_words uw JOIN words w ON w.id = uw.word_id
       WHERE uw.user_id = ? AND uw.due_at <= ?
       ORDER BY uw.due_at ASC LIMIT 10`,
    )
    .all(user.id, now) as CardRow[];
  let cards = due;
  if (cards.length < 5) {
    const have = new Set(cards.map((c) => c.id));
    const extra = db
      .prepare(
        `SELECT uw.id, uw.word_id, w.word, w.definitions, w.example, uw.status, uw.due_at, uw.repetitions
         FROM user_words uw JOIN words w ON w.id = uw.word_id
         WHERE uw.user_id = ?
         ORDER BY CASE uw.status WHEN 'new' THEN 0 WHEN 'learning' THEN 1 ELSE 2 END, uw.saved_at ASC
         LIMIT 20`,
      )
      .all(user.id) as CardRow[];
    for (const row of extra) {
      if (cards.length >= 5) break;
      if (!have.has(row.id)) {
        cards.push(row);
        have.add(row.id);
      }
    }
  }
  const total = (db.prepare("SELECT COUNT(*) AS n FROM user_words WHERE user_id = ?").get(user.id) as { n: number }).n;
  const dueCount = (db.prepare("SELECT COUNT(*) AS n FROM user_words WHERE user_id = ? AND due_at <= ?").get(user.id, now) as { n: number }).n;
  const reviewsToday = (
    db.prepare("SELECT COUNT(*) AS n FROM flashcard_reviews WHERE user_id = ? AND day = ?").get(user.id, dayKey()) as { n: number }
  ).n;
  return NextResponse.json({
    level: normalizeLevel(user.readingLevel),
    cards: cards.map((c) => ({
      id: c.id,
      wordId: c.word_id,
      word: c.word,
      definitions: parseJson(c.definitions, {}),
      example: c.example,
      status: c.status,
      dueAt: c.due_at,
      repetitions: c.repetitions,
    })),
    dueCount,
    reviewsToday,
    total,
  });
}
