import * as webpush from "web-push";
import { getDb, nowIso } from "./db";

export type PushSubscriptionInput = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
};

function configure() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:hello@curioread.example";
  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export function getVapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY || null;
}

export function saveSubscription(input: PushSubscriptionInput) {
  const db = getDb();
  const now = nowIso();
  db.prepare(
    `INSERT INTO push_subscriptions (endpoint, p256dh, auth, user_agent, created_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent, last_seen_at = excluded.last_seen_at`,
  ).run(input.endpoint, input.keys.p256dh, input.keys.auth, input.userAgent || "", now, now);
}

export function removeSubscription(endpoint: string) {
  const db = getDb();
  db.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").run(endpoint);
}

export function listSubscriptions() {
  const db = getDb();
  return db
    .prepare("SELECT endpoint, p256dh, auth FROM push_subscriptions")
    .all() as { endpoint: string; p256dh: string; auth: string }[];
}

export async function sendPushToAll(payload: { title: string; body: string; url?: string }) {
  if (!configure()) {
    return { sent: 0, failed: 0, skipped: true };
  }
  const subs = listSubscriptions();
  let sent = 0;
  let failed = 0;
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload),
        );
        sent += 1;
      } catch (error: any) {
        failed += 1;
        if (error && (error.statusCode === 404 || error.statusCode === 410)) {
          removeSubscription(sub.endpoint);
        }
      }
    }),
  );
  return { sent, failed, skipped: false };
}