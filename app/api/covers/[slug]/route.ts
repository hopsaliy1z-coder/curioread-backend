import { getDb } from "@/lib/db";
import { coverSvg } from "@/lib/covers";

export const runtime = "nodejs";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const row = getDb().prepare("SELECT category, cover_seed, title FROM articles WHERE slug = ?").get(slug) as
    | { category: string; cover_seed: number; title: string }
    | undefined;
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(coverSvg(row.category, row.cover_seed, row.title), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
