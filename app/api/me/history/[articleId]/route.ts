import { NextResponse } from "next/server";
import { getDb, nowIso } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { normalizeLevel } from "@/lib/levels";

export const runtime = "nodejs";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Create or update one reading-history entry. Also used for save, progress, and completion. */
export async function PATCH(req: Request, ctx: { params: Promise<{ articleId: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const articleId = Number((await ctx.params).articleId);
  if (!Number.isInteger(articleId)) return NextResponse.json({ error: "Invalid article." }, { status: 400 });
  const db = getDb();
  const article = db.prepare("SELECT id FROM articles WHERE id = ?").get(articleId);
  if (!article) return NextResponse.json({ error: "Article not found." }, { status: 404 });
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const old = db.prepare("SELECT * FROM user_articles WHERE user_id = ? AND article_id = ?").get(user.id, articleId) as
      | {
          saved: number;
          saved_at: string | null;
          last_level: string;
          position: number;
          progress: number;
          completed: number;
          first_read_at: string;
          last_read_at: string;
        }
      | undefined;
    const now = nowIso();
    const saved = typeof body.saved === "boolean" ? body.saved : !!old?.saved;
    const savedAt = saved ? old?.saved_at ?? now : null;
    const level = body.level !== undefined ? normalizeLevel(body.level, normalizeLevel(old?.last_level)) : normalizeLevel(old?.last_level);
    const progressIn = typeof body.progress === "number" && Number.isFinite(body.progress) ? clamp(body.progress, 0, 1) : 0;
    const progress = clamp(Math.max(old?.progress ?? 0, progressIn), 0, 1);
    const hasPosition = typeof body.position === "number" && Number.isFinite(body.position);
    const position = hasPosition ? clamp(body.position as number, 0, 100) : old?.position ?? 0;
    const completed = !!(old?.completed || body.completed === true || progress >= 0.92);
    const finalProgress = completed ? Math.max(progress, 0.92) : progress;
    const firstReadAt = old?.first_read_at ?? now;

    if (!old) {
      db.prepare(
        `INSERT INTO user_articles (user_id, article_id, saved, saved_at, last_level, position, progress, completed, first_read_at, last_read_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(user.id, articleId, saved ? 1 : 0, savedAt, level, position, finalProgress, completed ? 1 : 0, firstReadAt, now);
    } else {
      db.prepare(
        `UPDATE user_articles SET saved = ?, saved_at = ?, last_level = ?, position = ?, progress = ?, completed = ?, last_read_at = ?
         WHERE user_id = ? AND article_id = ?`,
      ).run(saved ? 1 : 0, savedAt, level, position, finalProgress, completed ? 1 : 0, now, user.id, articleId);
    }
    return NextResponse.json({
      ok: true,
      state: { saved, lastLevel: level, position, progress: finalProgress, completed, lastReadAt: now },
    });
  } catch (error) {
    console.error("history patch error", error);
    return NextResponse.json({ error: "Could not save reading progress." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ articleId: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const articleId = Number((await ctx.params).articleId);
  if (!Number.isInteger(articleId)) return NextResponse.json({ error: "Invalid article." }, { status: 400 });
  getDb().prepare("DELETE FROM user_articles WHERE user_id = ? AND article_id = ?").run(user.id, articleId);
  return NextResponse.json({ ok: true });
}
