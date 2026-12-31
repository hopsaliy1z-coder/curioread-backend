export class ApiError extends Error {
  status: number;
  code?: string;
  retryAfter?: number;
  remaining?: number;
  constructor(message: string, status: number, data?: { code?: string; retryAfter?: number; remaining?: number }) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = data?.code;
    this.retryAfter = data?.retryAfter;
    this.remaining = data?.remaining;
  }
}

export async function api<T>(url: string, options: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = options;
  const headers = new Headers(rest.headers);
  if (json !== undefined) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      cache: rest.cache ?? "no-store",
    });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0);
  }
  let data: unknown = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; code?: string; retryAfter?: number; remaining?: number };
    throw new ApiError(d.error || `Request failed (${res.status})`, res.status, d);
  }
  return data as T;
}

export function formatDate(iso: string | null | undefined, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", options).format(d);
}

export function formatLongDate(iso: string): string {
  return formatDate(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return "";
  const diff = Date.now() - d;
  const mins = Math.round(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

export function pct(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * 100);
}
