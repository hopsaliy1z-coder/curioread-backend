import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  clearSessionCookie,
  destroyCurrentSession,
  getSessionUser,
  toUserDTO,
  verifyPassword,
  type UserRow,
} from "@/lib/auth";
import { CATEGORY_SLUGS } from "@/lib/constants";
import { isLevel } from "@/lib/levels";
import { computeStats } from "@/lib/articles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  return NextResponse.json({ user, stats: computeStats(user.id, user.readingLevel) });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const updates: string[] = [];
    const values: unknown[] = [];
    const set = (col: string, value: unknown) => {
      updates.push(`${col} = ?`);
      values.push(value);
    };

    if (typeof body.name === "string" && body.name.trim()) {
      set("name", body.name.trim().slice(0, 60));
    }
    if (typeof body.avatar === "string") set("avatar", body.avatar.slice(0, 24));
    if (typeof body.bio === "string") set("bio", body.bio.trim().slice(0, 300));
    if (isLevel(body.readingLevel)) set("reading_level", body.readingLevel);
    if (typeof body.dailyGoal === "number" && Number.isFinite(body.dailyGoal)) {
      set("daily_goal", Math.max(5, Math.min(120, Math.round(body.dailyGoal))));
    }
    if (Array.isArray(body.favoriteCategories)) {
      const cleaned = [...new Set(body.favoriteCategories.filter((c): c is string => typeof c === "string" && (CATEGORY_SLUGS as string[]).includes(c)))];
      set("favorite_categories", JSON.stringify(cleaned));
    }
    if (typeof body.reminderTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.reminderTime)) {
      set("reminder_time", body.reminderTime);
    }
    if (typeof body.notifyDaily === "boolean") set("notify_daily", body.notifyDaily ? 1 : 0);
    if (typeof body.notifyStreak === "boolean") set("notify_streak", body.notifyStreak ? 1 : 0);
    if (body.theme === "light" || body.theme === "dark" || body.theme === "system") set("theme", body.theme);
    if (typeof body.autoSaveWords === "boolean") set("auto_save_words", body.autoSaveWords ? 1 : 0);

    if (updates.length === 0) return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
    values.push(user.id);
    getDb().prepare(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`).run(...values);
    const fresh = getDb().prepare("SELECT * FROM users WHERE id = ?").get(user.id) as UserRow;
    return NextResponse.json({ user: toUserDTO(fresh) });
  } catch (error) {
    console.error("profile update error", error);
    return NextResponse.json({ error: "Could not save your changes." }, { status: 500 });
  }
}

/** Delete the account and every piece of its data. Needs an explicit confirmation. */
export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  try {
    const body = (await req.json()) as { confirm?: string; password?: string };
    if (body.confirm !== "DELETE") {
      return NextResponse.json({ error: 'Type DELETE to confirm account deletion.' }, { status: 400 });
    }
    const row = getDb().prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string | null } | undefined;
    if (row?.password_hash && !verifyPassword(String(body.password ?? ""), row.password_hash)) {
      return NextResponse.json({ error: "Your password is not correct." }, { status: 401 });
    }
    getDb().prepare("DELETE FROM users WHERE id = ?").run(user.id);
    await destroyCurrentSession();
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("account delete error", error);
    return NextResponse.json({ error: "Could not delete the account. Please try again." }, { status: 500 });
  }
}
