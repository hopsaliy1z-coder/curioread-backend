import { NextResponse } from "next/server";
import { dayKey, getDb, nowIso } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  try {
    const body = (await req.json()) as { seconds?: number; articleId?: number | null };
    const seconds = Math.round(Number(body.seconds ?? 0));
    if (!Number.isFinite(seconds) || seconds < 1) return NextResponse.json({ ok: true });
    const safe = Math.min(seconds, 120);
    const articleId = Number.isInteger(body.articleId) ? Number(body.articleId) : null;
    const db = getDb();
    let validArticle: number | null = null;
    if (articleId && db.prepare("SELECT 1 FROM articles WHERE id = ?").get(articleId)) validArticle = articleId;
    const day = dayKey();
    db.prepare("INSERT INTO reading_sessions (user_id, article_id, seconds, day, created_at) VALUES (?, ?, ?, ?, ?)").run(
      user.id,
      validArticle,
      safe,
      day,
      nowIso(),
    );
    const row = db.prepare("SELECT COALESCE(SUM(seconds), 0) AS seconds FROM reading_sessions WHERE user_id = ? AND day = ?").get(user.id, day) as { seconds: number };
    return NextResponse.json({ ok: true, todayMinutes: Math.round(row.seconds / 60) });
  } catch (error) {
    console.error("reading time error", error);
    return NextResponse.json({ error: "Could not record reading time." }, { status: 500 });
  }
}
