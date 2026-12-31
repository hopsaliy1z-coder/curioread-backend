import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser, hashPassword, verifyPassword } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  try {
    const body = (await req.json()) as { currentPassword?: string; newPassword?: string };
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    if (newPassword.length < 8) return NextResponse.json({ error: "Your new password needs at least 8 characters." }, { status: 400 });
    if (newPassword.length > 200) return NextResponse.json({ error: "That password is too long." }, { status: 400 });
    const row = getDb().prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string | null };
    if (row.password_hash && !verifyPassword(currentPassword, row.password_hash)) {
      return NextResponse.json({ error: "Your current password is not correct." }, { status: 401 });
    }
    getDb().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(newPassword), user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("password change error", error);
    return NextResponse.json({ error: "Could not change the password." }, { status: 500 });
  }
}
