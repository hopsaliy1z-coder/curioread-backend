import Link from "next/link";
import { ArrowRight, Bookmark, BookOpen, Clock } from "lucide-react";
import { getCategory } from "@/lib/constants";
import type { ArticleSummaryDTO } from "@/lib/types";
import { formatDate, pct } from "@/lib/client";

export function coverUrl(slug: string): string {
  return `/api/covers/${encodeURIComponent(slug)}`;
}

export function kindLabel(kind: string): string | null {
  if (kind === "current") return "Fresh today";
  if (kind === "evergreen") return "Timeless";
  return null;
}

export default function ArticleCard({
  article,
  variant = "default",
  progress,
  saved = false,
  showSummary = true,
}: {
  article: ArticleSummaryDTO;
  variant?: "default" | "feature" | "compact" | "continue";
  progress?: number;
  saved?: boolean;
  showSummary?: boolean;
}) {
  const cat = getCategory(article.category);
  const flavor = kindLabel(article.kind);

  if (variant === "continue") {
    return (
      <Link href={`/article/${article.slug}`} className="continue-card" style={{ "--cat": cat?.color ?? "#1B2A4A" } as React.CSSProperties}>
        <div className="continue-cover">
          <img src={coverUrl(article.slug)} alt="" loading="lazy" />
        </div>
        <div className="continue-body">
          <div className="meta-row">
            <span className="cat-text">{cat?.name}</span>
            <span className="dot" />
            <span>{article.readingMinutes} min</span>
            {saved && <Bookmark size={14} fill="currentColor" aria-label="Saved" />}
          </div>
          <h3>{article.title}</h3>
          <div className="progress-line">
            <div className="progress-track">
              <span style={{ width: `${pct(progress ?? 0)}%` }} />
            </div>
            <span className="progress-number">{pct(progress ?? 0)}%</span>
          </div>
          <span className="continue-link">
            Continue reading <ArrowRight size={15} />
          </span>
        </div>
      </Link>
    );
  }

  return (
    <article className={`article-card card-${variant}`} style={{ "--cat": cat?.color ?? "#1B2A4A" } as React.CSSProperties}>
      <Link href={`/article/${article.slug}`} className="card-cover-link" aria-label={`Read ${article.title}`} tabIndex={-1}>
        <div className="card-cover">
          <img src={coverUrl(article.slug)} alt="" loading="lazy" />
          <div className="card-badges">
            <span className="badge badge-cat">{cat?.name}</span>
            {flavor && <span className={`badge badge-kind badge-${article.kind}`}>{flavor}</span>}
          </div>
          {saved && (
            <span className="saved-mark" aria-label="Saved">
              <Bookmark size={15} fill="currentColor" />
            </span>
          )}
        </div>
      </Link>
      <div className="card-body">
        <div className="meta-row">
          <Clock size={14} />
          <span>{article.readingMinutes} min read</span>
          <span className="dot" />
          <span>{formatDate(article.publishedAt, { day: "numeric", month: "short" })}</span>
        </div>
        <h3 className="card-title">
          <Link href={`/article/${article.slug}`}>{article.title}</Link>
        </h3>
        {showSummary && <p className="card-summary">{article.summary}</p>}
        <Link href={`/article/${article.slug}`} className="card-link">
          Read article <ArrowRight size={15} />
        </Link>
      </div>
    </article>
  );
}

export function CompactArticleRow({ article, meta }: { article: ArticleSummaryDTO; meta?: React.ReactNode }) {
  const cat = getCategory(article.category);
  return (
    <Link href={`/article/${article.slug}`} className="compact-row" style={{ "--cat": cat?.color ?? "#1B2A4A" } as React.CSSProperties}>
      <div className="compact-thumb">
        <img src={coverUrl(article.slug)} alt="" loading="lazy" />
      </div>
      <div className="compact-info">
        <div className="meta-row">
          <span className="cat-text">{cat?.name}</span>
          <span className="dot" />
          <BookOpen size={13} />
          <span>{article.readingMinutes} min</span>
        </div>
        <h3>{article.title}</h3>
        {meta}
      </div>
      <ArrowRight size={17} className="compact-arrow" />
    </Link>
  );
}
