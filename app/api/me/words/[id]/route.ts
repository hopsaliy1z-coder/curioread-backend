import { NextResponse } from "next/server";
import { getDb, nowIso } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid word." }, { status: 400 });
  const db = getDb();
  const row = db.prepare("SELECT id, status, note FROM user_words WHERE id = ? AND user_id = ?").get(id, user.id) as
    | { id: number; status: string; note: string }
    | undefined;
  if (!row) return NextResponse.json({ error: "Word not found." }, { status: 404 });
  try {
    const body = (await req.json()) as { status?: string; note?: string };
    const status = body.status === "new" || body.status === "learning" || body.status === "known" ? body.status : row.status;
    const note = typeof body.note === "string" ? body.note.slice(0, 500) : row.note;
    db.prepare("UPDATE user_words SET status = ?, note = ?, updated_at = ? WHERE id = ?").run(status, note, nowIso(), id);
    return NextResponse.json({ ok: true, status, note });
  } catch (error) {
    console.error("word patch error", error);
    return NextResponse.json({ error: "Could not update the word." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid word." }, { status: 400 });
  getDb().prepare("DELETE FROM user_words WHERE id = ? AND user_id = ?").run(id, user.id);
  return NextResponse.json({ ok: true });
}
