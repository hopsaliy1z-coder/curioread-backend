import { NextResponse } from "next/server";
import { getArticleBySlug, getUserState } from "@/lib/articles";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const article = getArticleBySlug(slug);
  if (!article) return NextResponse.json({ error: "Article not found." }, { status: 404 });
  const user = await getSessionUser();
  const userState = user ? getUserState(user.id, article.id) : null;
  let savedWordKeys: string[] = [];
  if (user) {
    const rows = getDb()
      .prepare(
        `SELECT w.word_key FROM user_words uw JOIN words w ON w.id = uw.word_id
         JOIN article_words aw ON aw.word_id = w.id WHERE uw.user_id = ? AND aw.article_id = ?`,
      )
      .all(user.id, article.id) as { word_key: string }[];
    savedWordKeys = rows.map((r) => r.word_key);
  }
  // The quiz answer key is included so the client can check answers instantly.
  return NextResponse.json({ article, userState, savedWordKeys }, { headers: { "Cache-Control": "no-store" } });
}
