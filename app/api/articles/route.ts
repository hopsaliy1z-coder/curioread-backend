import { NextResponse } from "next/server";
import { countArticles, listArticles } from "@/lib/articles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const category = url.searchParams.get("category") ?? undefined;
  const kind = url.searchParams.get("kind") ?? undefined;
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 24), 1), 60);
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);
  let articles = listArticles({ category, kind, limit: q ? 60 : limit, offset: q ? 0 : offset });
  if (q) {
    articles = articles.filter((a) => `${a.title} ${a.summary} ${a.category}`.toLowerCase().includes(q)).slice(0, limit);
  }
  return NextResponse.json({ articles, total: category ? countArticles(category) : countArticles() });
}
