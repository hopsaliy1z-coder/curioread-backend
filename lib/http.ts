/**
 * Returns the public origin of a request, including when it runs behind a preview proxy.
 * Browser POST requests send the public Origin/Referer, which is more reliable than the
 * internal Host header seen by the server.
 */
export function publicOrigin(req: Request): string {
  const headers = req.headers;
  const origin = headers.get("origin");
  if (origin && /^https?:\/\//i.test(origin)) return origin.replace(/\/$/, "");
  const referer = headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      // ignore malformed referer
    }
  }
  const host = (headers.get("x-forwarded-host") ?? headers.get("host"))?.split(",")[0]?.trim();
  if (host) {
    const forwardedProto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const proto = forwardedProto || (/^(localhost|127\.|\[::1\])/.test(host) ? "http" : "https");
    return `${proto}://${host}`;
  }
  return new URL(req.url).origin;
}

/** Redirect with a relative Location header so proxies and preview hosts keep the same origin. */
export function redirectTo(location: string, status = 302): Response {
  return new Response(null, { status, headers: { Location: location } });
}
