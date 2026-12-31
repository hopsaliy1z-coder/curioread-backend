import { NextResponse } from "next/server";
import { getDb, nowIso } from "@/lib/db";
import { createSession, normalizeEmail, setSessionCookie, type UserRow } from "@/lib/auth";
import { publicOrigin, redirectTo } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = publicOrigin(req);
  const fail = (code: string) => redirectTo(`/login?error=${code}`);
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return fail("google_not_configured");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = req.headers.get("cookie")?.match(/(?:^|;\s*)curioread_oauth_state=([^;]+)/)?.[1];
  if (!code || !state || !cookieState || state !== decodeURIComponent(cookieState)) return fail("google_state");
  if (url.searchParams.get("error")) return fail("google_cancelled");

  const appUrl = (process.env.APP_URL || origin).replace(/\/$/, "");
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) {
      console.error("google token error", tokenRes.status, (await tokenRes.text()).slice(0, 300));
      return fail("google_token");
    }
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) return fail("google_token");
    const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!infoRes.ok) return fail("google_profile");
    const profile = (await infoRes.json()) as { email?: string; email_verified?: boolean; name?: string };
    const email = normalizeEmail(profile.email ?? "");
    if (!email || profile.email_verified === false) return fail("google_email");
    const db = getDb();
    let user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
    if (!user) {
      const name = String(profile.name ?? email.split("@")[0]).trim().slice(0, 60);
      const info = db
        .prepare(
          `INSERT INTO users (email, password_hash, name, reading_level, email_verified, created_at) VALUES (?, NULL, ?, 'B1', 1, ?)`,
        )
        .run(email, name, nowIso());
      user = db.prepare("SELECT * FROM users WHERE id = ?").get(Number(info.lastInsertRowid)) as UserRow;
    } else if (!user.email_verified) {
      db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(user.id);
    }
    const session = createSession(user.id, true, req.headers.get("user-agent") ?? "");
    await setSessionCookie(session.token, session.expiresAt);
    const res = NextResponse.redirect(new URL("/?welcome=google", origin));
    res.cookies.set("curioread_oauth_state", "", { path: "/", maxAge: 0 });
    return res;
  } catch (error) {
    console.error("google callback error", error);
    return fail("google_failed");
  }
}
