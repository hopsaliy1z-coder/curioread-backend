import { CATEGORIES } from "./constants";
import {
  categoryCounts,
  getArticleBySlug,
  getTodayArticles,
  listArticles,
  listContinueReading,
  listHistory,
  listSaved,
} from "./articles";
import type { ArticleSummaryDTO, HistoryItemDTO } from "./types";

export function recommendedArticles(userId: number | null, favorites: string[] = [], limit = 6): ArticleSummaryDTO[] {
  const today = getTodayArticles();
  const exclude = today.map((a) => a.id);
  let picked: ArticleSummaryDTO[] = [];
  if (userId) {
    const history = listHistory(userId);
    const seen = new Set(history.map((h) => h.id));
    exclude.push(...history.map((h) => h.id));
    // Prefer unfinished favorites and fresh categories, then fill with unseen articles.
    const pool = listArticles({ limit: 60, excludeIds: exclude });
    const fav = pool.filter((a) => favorites.includes(a.category));
    const rest = pool.filter((a) => !favorites.includes(a.category));
    picked = [...fav.slice(0, Math.ceil(limit / 2)), ...rest].slice(0, limit);
    if (picked.length < limit) {
      const extra = listArticles({ limit: 30 }).filter((a) => !exclude.includes(a.id) && !picked.some((p) => p.id === a.id));
      picked = [...picked, ...extra].slice(0, limit);
    }
    void seen;
  } else {
    const pool = listArticles({ limit: 60, excludeIds: exclude });
    const fav = pool.filter((a) => favorites.includes(a.category));
    const rest = pool.filter((a) => !favorites.includes(a.category));
    picked = [...fav, ...rest].slice(0, limit);
  }
  return picked.slice(0, limit);
}

export function getHomeData(userId: number | null, favorites: string[] = []) {
  const today = getTodayArticles();
  const continueReading = userId ? listContinueReading(userId, 4) : [];
  const saved = userId ? listSaved(userId, 4) : [];
  const recommended = recommendedArticles(userId, favorites, 6);
  return {
    today,
    continueReading,
    saved,
    recommended,
    categories: CATEGORIES.map((c) => ({ ...c, count: categoryCounts()[c.slug] ?? 0 })),
    totalArticles: Object.values(categoryCounts()).reduce((a, b) => a + b, 0),
  };
}

export type HomeData = ReturnType<typeof getHomeData>;

export function getArticlePreview(slug: string): ArticleSummaryDTO | null {
  const article = getArticleBySlug(slug);
  if (!article) return null;
  const { versions: _v, vocab: _vo, quiz: _q, ...summary } = article;
  return summary;
}

export function continueCardFromHistory(items: HistoryItemDTO[]): HistoryItemDTO[] {
  return items.filter((h) => !h.completed && h.progress > 0.015);
}
