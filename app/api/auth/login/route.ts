import { NextResponse } from "next/server";
import { getDb, nowIso } from "@/lib/db";
import {
  LOCK_MINUTES,
  MAX_LOGIN_FAILS,
  SESSION_LONG_DAYS,
  createSession,
  isValidEmail,
  normalizeEmail,
  setSessionCookie,
  toUserDTO,
  verifyPassword,
  type UserRow,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; password?: string; remember?: boolean };
    const email = normalizeEmail(String(body.email ?? ""));
    const password = String(body.password ?? "");
    const remember = body.remember !== false;
    if (!isValidEmail(email) || !password) {
      return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
    }
    const db = getDb();
    const limit = db.prepare("SELECT fails, locked_until FROM login_limits WHERE email = ?").get(email) as
      | { fails: number; locked_until: string | null }
      | undefined;
    if (limit?.locked_until && limit.locked_until > nowIso()) {
      const retryAfter = Math.max(1, Math.ceil((new Date(limit.locked_until).getTime() - Date.now()) / 1000));
      return NextResponse.json(
        {
          error: `Too many wrong attempts. Please wait ${Math.ceil(retryAfter / 60)} minute${retryAfter > 60 ? "s" : ""} and try again.`,
          code: "LOCKED",
          retryAfter,
        },
        { status: 423, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
    const ok = user ? verifyPassword(password, user.password_hash) : false;
    if (!user || !ok) {
      const fails = (limit?.fails ?? 0) + 1;
      if (fails >= MAX_LOGIN_FAILS) {
        const until = new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString();
        db.prepare(
          `INSERT INTO login_limits (email, fails, locked_until, updated_at) VALUES (?, 0, ?, ?)
           ON CONFLICT(email) DO UPDATE SET fails = 0, locked_until = excluded.locked_until, updated_at = excluded.updated_at`,
        ).run(email, until, nowIso());
        return NextResponse.json(
          {
            error: `Too many wrong attempts. Login is locked for ${LOCK_MINUTES} minutes.`,
            code: "LOCKED",
            retryAfter: LOCK_MINUTES * 60,
          },
          { status: 423, headers: { "Retry-After": String(LOCK_MINUTES * 60) } },
        );
      }
      db.prepare(
        `INSERT INTO login_limits (email, fails, locked_until, updated_at) VALUES (?, ?, NULL, ?)
         ON CONFLICT(email) DO UPDATE SET fails = excluded.fails, locked_until = NULL, updated_at = excluded.updated_at`,
      ).run(email, fails, nowIso());
      const remaining = MAX_LOGIN_FAILS - fails;
      return NextResponse.json(
        {
          error: `That email and password do not match. ${remaining} attempt${remaining === 1 ? "" : "s"} left before a short lock.`,
          code: "BAD_CREDENTIALS",
          remaining,
        },
        { status: 401 },
      );
    }

    db.prepare("DELETE FROM login_limits WHERE email = ?").run(email);
    const session = createSession(user.id, remember, req.headers.get("user-agent") ?? "");
    await setSessionCookie(session.token, session.expiresAt);
    return NextResponse.json({
      user: toUserDTO(user),
      rememberDays: remember ? SESSION_LONG_DAYS : 1,
    });
  } catch (error) {
    console.error("login error", error);
    return NextResponse.json({ error: "Could not log in. Please try again." }, { status: 500 });
  }
}
