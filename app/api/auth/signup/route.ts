import { NextResponse } from "next/server";
import { getDb, nowIso } from "@/lib/db";
import { getSessionUser, hashPassword, isValidEmail, normalizeEmail, createSession, setSessionCookie, issueToken } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { userById } from "@/lib/auth";
import { publicOrigin } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { name?: string; email?: string; password?: string };
    const email = normalizeEmail(String(body.email ?? ""));
    const password = String(body.password ?? "");
    const name = String(body.name ?? "").trim().slice(0, 60) || email.split("@")[0].slice(0, 60);
    if (!isValidEmail(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    if (password.length < 8) return NextResponse.json({ error: "Your password needs at least 8 characters." }, { status: 400 });
    if (password.length > 200) return NextResponse.json({ error: "That password is too long." }, { status: 400 });

    const db = getDb();
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: number } | undefined;
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists. Try logging in." }, { status: 409 });
    }
    const info = db
      .prepare(
        `INSERT INTO users (email, password_hash, name, reading_level, created_at) VALUES (?, ?, ?, 'B1', ?)`,
      )
      .run(email, hashPassword(password), name, nowIso());
    const userId = Number(info.lastInsertRowid);

    const token = issueToken(userId, "verify", "", 24 * 60);
    const mail = await sendVerificationEmail(email, name, token, publicOrigin(req));
    const session = createSession(userId, true, req.headers.get("user-agent") ?? "");
    await setSessionCookie(session.token, session.expiresAt);
    const user = userById(userId);
    return NextResponse.json({ user, devVerifyUrl: mail.devUrl }, { status: 201 });
  } catch (error) {
    console.error("signup error", error);
    return NextResponse.json({ error: "Could not create the account. Please try again." }, { status: 500 });
  }
}

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({ user });
}
