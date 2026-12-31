import { NextResponse } from "next/server";
import { dayKey, getDb, nowIso } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

const AGAIN_MINUTES = 10;

/** Spaced repetition: "I know" pushes the next review out; "I don't know" brings it back in 10 minutes. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  try {
    const body = (await req.json()) as { wordId?: number; knew?: boolean };
    const wordId = Number(body.wordId);
    const knew = body.knew === true;
    if (!Number.isInteger(wordId)) return NextResponse.json({ error: "Invalid word." }, { status: 400 });
    const db = getDb();
    const row = db.prepare("SELECT id, word_id, status, repetitions FROM user_words WHERE user_id = ? AND word_id = ?").get(user.id, wordId) as
      | { id: number; word_id: number; status: string; repetitions: number }
      | undefined;
    if (!row) return NextResponse.json({ error: "This word is not in your word list." }, { status: 404 });

    const now = new Date();
    let dueAt: Date;
    let intervalDays: number;
    let repetitions: number;
    let status: string;
    let nextLabel: string;
    if (knew) {
      repetitions = row.repetitions + 1;
      const days = [1, 3, 7, 14, 30, 60];
      intervalDays = days[Math.min(repetitions - 1, days.length - 1)];
      dueAt = new Date(now.getTime() + intervalDays * 86_400_000);
      status = repetitions >= 3 || row.status === "known" ? "known" : "learning";
      nextLabel = intervalDays === 1 ? "Tomorrow" : `In ${intervalDays} days`;
    } else {
      repetitions = 0;
      intervalDays = AGAIN_MINUTES / 1440;
      dueAt = new Date(now.getTime() + AGAIN_MINUTES * 60_000);
      status = "learning";
      nextLabel = `In ${AGAIN_MINUTES} minutes`;
    }
    const reviewedAt = now.toISOString();
    const tx = db.transaction(() => {
      db.prepare("UPDATE user_words SET status = ?, due_at = ?, interval_days = ?, repetitions = ?, updated_at = ? WHERE id = ?").run(
        status,
        dueAt.toISOString(),
        intervalDays,
        repetitions,
        reviewedAt,
        row.id,
      );
      db.prepare("INSERT INTO flashcard_reviews (user_id, word_id, knew, reviewed_at, day) VALUES (?, ?, ?, ?, ?)").run(
        user.id,
        wordId,
        knew ? 1 : 0,
        reviewedAt,
        dayKey(now),
      );
    });
    tx();
    const remaining = (
      db.prepare("SELECT COUNT(*) AS n FROM user_words WHERE user_id = ? AND due_at <= ?").get(user.id, nowIso()) as { n: number }
    ).n;
    return NextResponse.json({ ok: true, status, dueAt: dueAt.toISOString(), intervalDays, repetitions, nextLabel, dueCount: remaining });
  } catch (error) {
    console.error("flashcard review error", error);
    return NextResponse.json({ error: "Could not save the review." }, { status: 500 });
  }
}
