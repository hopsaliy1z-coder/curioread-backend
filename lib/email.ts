import { getDb, nowIso } from "./db";

const FROM = process.env.EMAIL_FROM || "CurioRead <hello@curioread.app>";

function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(title: string, intro: string, buttonLabel: string, url: string, footer: string): string {
  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:#FAF7F0;font-family:Arial,Helvetica,sans-serif;color:#22252A">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e9e1d2">
      <tr><td style="background:#1B2A4A;padding:26px 32px;color:#FAF7F0;font-size:22px;font-weight:bold;letter-spacing:-.3px">CurioRead <span style="color:#F4A23C">✦</span></td></tr>
      <tr><td style="padding:32px">
        <h1 style="font-size:24px;line-height:1.25;margin:0 0 12px;color:#1B2A4A">${escapeHtml(title)}</h1>
        <p style="font-size:16px;line-height:1.6;margin:0 0 24px;color:#3d4350">${intro}</p>
        <a href="${escapeHtml(url)}" style="display:inline-block;background:#F4A23C;color:#1B2A4A;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:999px">${escapeHtml(buttonLabel)}</a>
        <p style="font-size:13px;line-height:1.6;margin:24px 0 0;color:#6b7280">If the button does not work, copy this link into your browser:<br><span style="word-break:break-all;color:#1B2A4A">${escapeHtml(url)}</span></p>
      </td></tr>
      <tr><td style="padding:18px 32px;background:#FAF7F0;font-size:12px;color:#6b7280">${footer}</td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}

async function deliver(to: string, subject: string, html: string, text: string, kind: string): Promise<{ delivered: boolean }> {
  const db = getDb();
  db.prepare("INSERT INTO email_outbox (to_email, subject, html, text, kind, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
    to,
    subject,
    html,
    text,
    kind,
    nowIso(),
  );
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email:${kind}] to=${to} subject="${subject}"\n${text}`);
    return { delivered: false };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject, html, text }),
    });
    if (!res.ok) {
      console.error("[email] Resend error", res.status, (await res.text()).slice(0, 300));
      return { delivered: false };
    }
    return { delivered: true };
  } catch (error) {
    console.error("[email] send failed", error);
    return { delivered: false };
  }
}

export async function sendVerificationEmail(to: string, name: string, token: string, devBase?: string): Promise<{ delivered: boolean; devUrl: string | null }> {
  const url = `${appUrl()}/api/auth/verify?token=${encodeURIComponent(token)}`;
  const html = layout(
    `Welcome, ${name || "reader"}!`,
    "One small step: confirm your email address so your reading history, word list, and streak stay safe.",
    "Verify my email",
    url,
    "You received this email because someone created a CurioRead account with this address. If that was not you, you can ignore this message.",
  );
  const text = `Welcome to CurioRead!\n\nVerify your email: ${url}\n\nThis link expires in 24 hours.`;
  const result = await deliver(to, "Confirm your CurioRead email", html, text, "verify");
  const devUrl = result.delivered ? null : `${(devBase || appUrl()).replace(/\/$/, "")}/api/auth/verify?token=${encodeURIComponent(token)}`;
  return { ...result, devUrl };
}

export async function sendPasswordResetEmail(to: string, token: string, devBase?: string): Promise<{ delivered: boolean; devUrl: string | null }> {
  const url = `${appUrl()}/reset?token=${encodeURIComponent(token)}`;
  const html = layout(
    "Reset your password",
    "We received a request to reset your CurioRead password. Choose a new one with at least 8 characters.",
    "Choose a new password",
    url,
    "This link expires in 30 minutes. If you did not ask for a reset, you can safely ignore this email.",
  );
  const text = `Reset your CurioRead password: ${url}\n\nThis link expires in 30 minutes.`;
  const result = await deliver(to, "Reset your CurioRead password", html, text, "reset");
  const devUrl = result.delivered ? null : `${(devBase || appUrl()).replace(/\/$/, "")}/reset?token=${encodeURIComponent(token)}`;
  return { ...result, devUrl };
}
