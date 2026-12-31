import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { countRecentTokens, getSessionUser, issueToken } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { publicOrigin } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  if (user.emailVerified) return NextResponse.json({ error: "Your email is already verified." }, { status: 400 });
  if (countRecentTokens(user.id, "verify", 1) >= 2) {
    return NextResponse.json({ error: "Please wait a minute before asking for another email." }, { status: 429 });
  }
  const token = issueToken(user.id, "verify", "", 24 * 60);
  const mail = await sendVerificationEmail(user.email, user.name, token, publicOrigin(req));
  return NextResponse.json({ ok: true, delivered: mail.delivered, devVerifyUrl: mail.devUrl });
}
