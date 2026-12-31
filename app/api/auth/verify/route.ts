import { getDb } from "@/lib/db";
import { consumeToken, getSessionUser } from "@/lib/auth";
import { redirectTo } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const user = await getSessionUser();
  const target = user ? "/settings?verified=1" : "/login?verified=1";
  if (!token) return redirectTo("/login?verify=invalid");
  const row = consumeToken(token, "verify");
  if (!row) return redirectTo(user ? "/settings?verify=invalid" : "/login?verify=invalid");
  getDb().prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(row.userId);
  return redirectTo(target);
}
