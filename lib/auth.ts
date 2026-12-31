import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { getDb, nowIso, parseJson } from "./db";
import { CATEGORY_SLUGS, DEFAULT_LEVEL, type CategorySlug, type Level } from "./constants";
import { normalizeLevel } from "./levels";
import type { UserDTO } from "./types";

export const SESSION_COOKIE = "curioread_session";
export const SESSION_SHORT_DAYS = 1;
export const SESSION_LONG_DAYS = 30;
export const MAX_LOGIN_FAILS = 5;
export const LOCK_MINUTES = 10;

export interface UserRow {
  id: number;
  email: string;
  password_hash: string | null;
  name: string;
  avatar: string;
  bio: string;
  reading_level: string;
  daily_goal: number;
  favorite_categories: string;
  reminder_time: string;
  notify_daily: number;
  notify_streak: number;
  theme: string;
  auto_save_words: number;
  email_verified: number;
  created_at: string;
}

export function toUserDTO(row: UserRow): UserDTO {
  const favorites = parseJson<string[]>(row.favorite_categories, []).filter((c): c is CategorySlug =>
    (CATEGORY_SLUGS as string[]).includes(c),
  );
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatar: row.avatar,
    bio: row.bio,
    readingLevel: normalizeLevel(row.reading_level, DEFAULT_LEVEL) as Level,
    dailyGoal: row.daily_goal,
    favoriteCategories: favorites,
    reminderTime: row.reminder_time,
    notifyDaily: !!row.notify_daily,
    notifyStreak: !!row.notify_streak,
    theme: row.theme === "dark" || row.theme === "light" ? row.theme : "system",
    autoSaveWords: !!row.auto_save_words,
    emailVerified: !!row.email_verified,
    createdAt: row.created_at,
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 11);
}

export function verifyPassword(password: string, hash: string | null): boolean {
  if (!hash) return false;
  try {
    return bcrypt.compareSync(password, hash);
  } catch {
    return false;
  }
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createSession(userId: number, remember: boolean, userAgent = ""): { token: string; expiresAt: Date } {
  const db = getDb();
  const token = randomToken(32);
  const days = remember ? SESSION_LONG_DAYS : SESSION_SHORT_DAYS;
  const expiresAt = new Date(Date.now() + days * 86_400_000);
  db.prepare("INSERT INTO sessions (id, user_id, expires_at, created_at, user_agent) VALUES (?, ?, ?, ?, ?)").run(
    hashToken(token),
    userId,
    expiresAt.toISOString(),
    nowIso(),
    userAgent.slice(0, 250),
  );
  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && (process.env.APP_URL ?? "").startsWith("https://"),
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}

export async function getSessionUser(): Promise<UserDTO | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), nowIso()) as UserRow | undefined;
  return row ? toUserDTO(row) : null;
}

export async function requireUser(): Promise<UserDTO | null> {
  return getSessionUser();
}

export async function destroyCurrentSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) getDb().prepare("DELETE FROM sessions WHERE id = ?").run(hashToken(token));
  await clearSessionCookie();
}

export function deleteExpiredSessions() {
  getDb().prepare("DELETE FROM sessions WHERE expires_at <= ?").run(nowIso());
}

export function userById(id: number): UserDTO | null {
  const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  return row ? toUserDTO(row) : null;
}

export function countRecentTokens(userId: number, kind: string, windowMinutes = 2): number {
  const cutoff = new Date(Date.now() - windowMinutes * 60_000).toISOString();
  const row = getDb()
    .prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE user_id = ? AND kind = ? AND created_at > ?")
    .get(userId, kind, cutoff) as { n: number };
  return row.n;
}

export function issueToken(userId: number, kind: "verify" | "reset", meta = "", ttlMinutes = 60): string {
  const db = getDb();
  const token = randomToken(32);
  db.prepare("INSERT INTO auth_tokens (user_id, kind, token_hash, meta, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
    userId,
    kind,
    hashToken(token),
    meta,
    new Date(Date.now() + ttlMinutes * 60_000).toISOString(),
    nowIso(),
  );
  return token;
}

export function consumeToken(token: string, kind: "verify" | "reset"): { userId: number; meta: string } | null {
  const db = getDb();
  const row = db
    .prepare("SELECT id, user_id, meta, expires_at, used_at FROM auth_tokens WHERE token_hash = ? AND kind = ?")
    .get(hashToken(token), kind) as { id: number; user_id: number; meta: string; expires_at: string; used_at: string | null } | undefined;
  if (!row || row.used_at || row.expires_at <= nowIso()) return null;
  db.prepare("UPDATE auth_tokens SET used_at = ? WHERE id = ?").run(nowIso(), row.id);
  return { userId: row.user_id, meta: row.meta };
}
