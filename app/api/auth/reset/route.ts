import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { consumeToken, hashPassword } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { token?: string; password?: string };
    const token = String(body.token ?? "");
    const password = String(body.password ?? "");
    if (password.length < 8) return NextResponse.json({ error: "Your new password needs at least 8 characters." }, { status: 400 });
    if (password.length > 200) return NextResponse.json({ error: "That password is too long." }, { status: 400 });
    const row = consumeToken(token, "reset");
    if (!row) return NextResponse.json({ error: "This reset link is invalid or has expired. Request a new one." }, { status: 400 });
    const db = getDb();
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), row.userId);
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.userId);
    db.prepare("DELETE FROM login_limits WHERE email = (SELECT email FROM users WHERE id = ?)").run(row.userId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("reset error", error);
    return NextResponse.json({ error: "Could not reset the password. Please try again." }, { status: 500 });
  }
}
