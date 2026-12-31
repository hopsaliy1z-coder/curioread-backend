"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import ArticleCard from "@/components/ArticleCard";
import { api } from "@/lib/client";
import { CATEGORIES, getCategory } from "@/lib/constants";
import type { ArticleSummaryDTO } from "@/lib/types";

type SortKey = "newest" | "oldest" | "title";

export default function CategoryPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug ?? "");
  const cat = getCategory(slug);
  const [articles, setArticles] = useState<ArticleSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<SortKey>("newest");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cat) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    api<{ articles: ArticleSummaryDTO[]; total: number }>(`/api/articles?category=${encodeURIComponent(slug)}&limit=60`)
      .then((res) => {
        if (active) setArticles(res.articles);
      })
      .catch((e) => {
        if (active) setError((e as Error).message || "Could not load this category.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, cat]);

  const sorted = useMemo(() => {
    const list = [...articles];
    if (sort === "oldest") list.sort((a, b) => (a.publishedAt > b.publishedAt ? 1 : -1));
    else if (sort === "title") list.sort((a, b) => a.title.localeCompare(b.title));
    else list.sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));
    return list;
  }, [articles, sort]);

  if (!cat) {
    return (
      <div className="container page-shell">
        <div className="empty-panel" style={{ marginTop: 40 }}>
          <BookOpen size={28} />
          <h3>That category does not exist</h3>
          <p>Pick one of our {CATEGORIES.length} reading worlds instead.</p>
          <Link href="/" className="btn btn-primary" style={{ marginTop: 8 }}>
            <ArrowLeft size={17} /> Back to Discover
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="category-page" style={{ "--cat": cat.color } as React.CSSProperties}>
      <section className="category-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb" style={{ marginBottom: 20 }}>
            <Link href="/">Discover</Link>
            <ArrowRight size={13} />
            <span aria-current="page">{cat.name}</span>
          </nav>
          <div className="category-hero-grid">
            <div>
              <span className="section-eyebrow" style={{ color: "inherit", opacity: 0.85 }}>Reading category</span>
              <h1>{cat.name}</h1>
              <p className="category-hero-tagline">{cat.tagline}</p>
              <p className="category-hero-blurb">{cat.blurb} Every story is written at six levels, so you can choose how much English you want to stretch today.</p>
            </div>
            <div className="category-hero-art" aria-hidden="true">
              <span className="category-hero-num">{String(CATEGORIES.findIndex((c) => c.slug === cat.slug) + 1).padStart(2, "0")}</span>
              <span className="category-hero-count">
                <strong>{loading ? "…" : articles.length}</strong>
                stories to explore
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="container page-shell category-content">
        <div className="category-switcher" aria-label="Other categories">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/category/${c.slug}`} className={`cat-pill ${c.slug === slug ? "active" : ""}`} style={{ "--cat": c.color } as React.CSSProperties}>
              {c.name}
            </Link>
          ))}
        </div>

        <div className="category-toolbar">
          <h2 className="section-title" style={{ fontSize: "1.55rem" }}>
            {loading ? "Gathering stories…" : `${articles.length} ${cat.name} ${articles.length === 1 ? "story" : "stories"}`}
          </h2>
          <label className="sort-control">
            <span>Sort by</span>
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort stories">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title A–Z</option>
            </select>
          </label>
        </div>

        {loading ? (
          <div className="cards-grid">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skeleton skeleton-card" />
            ))}
          </div>
        ) : error ? (
          <div className="empty-panel">
            <BookOpen size={28} />
            <h3>Could not load these stories</h3>
            <p>{error}</p>
          </div>
        ) : sorted.length === 0 ? (
          <div className="empty-panel">
            <BookOpen size={28} />
            <h3>No stories here yet</h3>
            <p>A new {cat.name} story arrives every day. Try another category in the meantime.</p>
          </div>
        ) : (
          <div className="cards-grid">
            {sorted.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
