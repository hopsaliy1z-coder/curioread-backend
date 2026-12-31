import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  countRecentTokens,
  getSessionUser,
  isValidEmail,
  issueToken,
  normalizeEmail,
  toUserDTO,
  verifyPassword,
  type UserRow,
} from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { publicOrigin } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  try {
    const body = (await req.json()) as { newEmail?: string; password?: string };
    const email = normalizeEmail(String(body.newEmail ?? ""));
    if (!isValidEmail(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    if (email === user.email.toLowerCase()) return NextResponse.json({ error: "That is already your email address." }, { status: 400 });
    const db = getDb();
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as UserRow;
    if (row.password_hash && !verifyPassword(String(body.password ?? ""), row.password_hash)) {
      return NextResponse.json({ error: "Your password is not correct." }, { status: 401 });
    }
    const taken = db.prepare("SELECT id FROM users WHERE email = ? AND id != ?").get(email, user.id);
    if (taken) return NextResponse.json({ error: "That email is already used by another account." }, { status: 409 });
    if (countRecentTokens(user.id, "verify", 1) >= 2) {
      return NextResponse.json({ error: "Please wait a minute before asking for another email." }, { status: 429 });
    }
    db.prepare("UPDATE users SET email = ?, email_verified = 0 WHERE id = ?").run(email, user.id);
    const token = issueToken(user.id, "verify", "", 24 * 60);
    const mail = await sendVerificationEmail(email, user.name, token, publicOrigin(req));
    const fresh = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as UserRow;
    return NextResponse.json({ ok: true, user: toUserDTO(fresh), delivered: mail.delivered, devVerifyUrl: mail.devUrl });
  } catch (error) {
    console.error("email change error", error);
    return NextResponse.json({ error: "Could not change the email." }, { status: 500 });
  }
}
