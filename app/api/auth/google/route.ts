import { NextResponse } from "next/server";
import { randomToken } from "@/lib/auth";
import { publicOrigin, redirectTo } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const origin = publicOrigin(req);
  if (!clientId || !clientSecret) {
    return redirectTo("/login?error=google_not_configured");
  }
  const appUrl = (process.env.APP_URL || origin).replace(/\/$/, "");
  const state = randomToken(24);
  const redirectUri = `${appUrl}/api/auth/google/callback`;
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  url.searchParams.set("access_type", "online");
  const res = NextResponse.redirect(url);
  res.cookies.set("curioread_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: appUrl.startsWith("https://"),
    path: "/",
    maxAge: 600,
  });
  return res;
}
