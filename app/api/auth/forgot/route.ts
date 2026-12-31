import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { isValidEmail, issueToken, normalizeEmail } from "@/lib/auth";
import { sendPasswordResetEmail } from "@/lib/email";
import { publicOrigin } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string };
    const email = normalizeEmail(String(body.email ?? ""));
    const generic = { ok: true, message: "If an account exists for that email, a reset link is on its way." };
    if (!isValidEmail(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    const user = getDb().prepare("SELECT id, email FROM users WHERE email = ?").get(email) as { id: number; email: string } | undefined;
    if (!user) return NextResponse.json(generic);
    // Avoid flooding an inbox: at most 3 reset emails per account in 10 minutes.
    const recent = getDb()
      .prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE user_id = ? AND kind = 'reset' AND created_at > ?")
      .get(user.id, new Date(Date.now() - 10 * 60_000).toISOString()) as { n: number };
    if (recent.n >= 3) return NextResponse.json(generic);
    const token = issueToken(user.id, "reset", "", 30);
    const mail = await sendPasswordResetEmail(user.email, token, publicOrigin(req));
    return NextResponse.json({ ...generic, devResetUrl: mail.devUrl });
  } catch (error) {
    console.error("forgot error", error);
    return NextResponse.json({ ok: true, message: "If an account exists for that email, a reset link is on its way." });
  }
}
