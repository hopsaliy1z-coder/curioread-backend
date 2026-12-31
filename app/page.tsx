"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Headphones,
  Layers,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useApp } from "@/components/Providers";
import ArticleCard, { coverUrl } from "@/components/ArticleCard";
import { api, formatLongDate } from "@/lib/client";
import { getGuestHistory } from "@/lib/guest";
import { CATEGORIES, LEVELS, LEVEL_INFO, SLOGAN } from "@/lib/constants";
import type { HistoryItemDTO } from "@/lib/types";
import type { HomeData } from "@/lib/home";

export default function HomePage() {
  const { user, authLoading, dataVersion } = useApp();
  const [data, setData] = useState<HomeData | null>(null);
  const [guestHistory, setGuestHistory] = useState<HistoryItemDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setLoading(true);
    api<HomeData>("/api/home")
      .then((res) => {
        if (!active) return;
        setData(res);
        setGuestHistory(getGuestHistory());
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user?.id, dataVersion]);

  const continueReading = useMemo(() => {
    if (user) return data?.continueReading ?? [];
    return guestHistory.filter((h) => !h.completed && h.progress > 0.015).slice(0, 4);
  }, [user, data, guestHistory]);

  const saved = useMemo(() => {
    if (user) return data?.saved ?? [];
    return guestHistory.filter((h) => h.saved).slice(0, 4);
  }, [user, data, guestHistory]);

  const today = data?.today ?? [];
  const lead = today[0];
  const second = data?.recommended[0] ?? today[1];
  const todayLabel = formatLongDate(new Date().toISOString());

  return (
    <div className="home">
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="hero-eyebrow">
              <Sparkles size={15} /> {SLOGAN}
            </span>
            <h1>
              Read the world in <em>clear English.</em>
            </h1>
            <p className="hero-lede">
              One fascinating story, written six ways. Pick the level that feels right, tap a hard word
              for a simple explanation, and let curiosity do the rest.
            </p>
            <div className="hero-cta">
              <a href="#today" className="btn btn-primary btn-lg">
                Start with today&apos;s stories <ArrowRight size={18} />
              </a>
              {!user && (
                <Link href="/signup" className="btn btn-secondary btn-lg">
                  Create a free account
                </Link>
              )}
            </div>
            <div className="hero-trust">
              <div>
                <strong>{data?.totalArticles ?? "50+"}</strong>
                <span>fascinating articles</span>
              </div>
              <div>
                <strong>6</strong>
                <span>reading levels, A1–C2</span>
              </div>
              <div>
                <strong>{CATEGORIES.length}</strong>
                <span>new stories every day</span>
              </div>
            </div>
          </div>

          <div className="hero-stage" aria-hidden={loading || !lead}>
            <div className="hero-blob" />
            {lead && (
              <Link href={`/article/${lead.slug}`} className="hero-card hero-card-main">
                <img src={coverUrl(lead.slug)} alt="" />
                <div className="hero-card-caption">
                  <span>Today&apos;s pick</span>
                  <strong>{lead.title}</strong>
                </div>
              </Link>
            )}
            {second && (
              <Link href={`/article/${second.slug}`} className="hero-card hero-card-back" tabIndex={-1}>
                <img src={coverUrl(second.slug)} alt="" />
              </Link>
            )}
            <div className="hero-word-card">
              <div className="hero-word-head">
                <span className="hero-word">curiosity</span>
                <span className="sound-dot">
                  <Volume2 size={15} />
                </span>
              </div>
              <p>Curiosity is a strong wish to know or learn something.</p>
              <small>“Her curiosity led her to read one more story.”</small>
            </div>
            <div className="hero-level-pill">
              <Layers size={15} /> A1 <span>→</span> C2 · same story
            </div>
          </div>
        </div>
      </section>

      <section className="levels-band">
        <div className="container levels-inner">
          <div className="levels-copy">
            <strong>Six levels. One story.</strong>
            <span>Every version keeps the same facts, names, and ideas, written for the level you choose.</span>
          </div>
          <div className="level-chips" aria-label="Reading levels">
            {LEVELS.map((l, i) => (
              <span key={l} className="level-chip" style={{ "--i": i } as React.CSSProperties}>
                <b>{l}</b> {LEVEL_INFO[l].name}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="container home-sections">
        <section className="section" id="today">
          <div className="section-head">
            <div>
              <span className="section-eyebrow">Fresh off the press</span>
              <h2 className="section-title">Today&apos;s Articles</h2>
              <p className="section-sub">{todayLabel} · a new story in every category, every morning.</p>
            </div>
            <span className="daily-chip">
              <span className="pulse-dot" /> {CATEGORIES.length} new articles daily
            </span>
          </div>
          {loading ? (
            <div className="today-grid">
              <div className="skeleton skeleton-card" />
              <div className="skeleton skeleton-card" />
            </div>
          ) : today.length > 0 ? (
            <div className="today-grid">
              {today.map((article) => (
                <ArticleCard key={article.id} article={article} variant="feature" />
              ))}
            </div>
          ) : (
            <div className="empty-panel">
              <BookOpen size={26} />
              <h3>New stories are on their way</h3>
              <p>The daily writer publishes a new article in every category each morning. In the meantime, explore the library below.</p>
            </div>
          )}
        </section>

        <section className="section" id="continue">
          <div className="section-head">
            <div>
              <span className="section-eyebrow">{user ? "Welcome back" : "Your place is saved"}</span>
              <h2 className="section-title">Continue Reading</h2>
            </div>
            {continueReading.length > 0 && (
              <Link href="/library" className="link-arrow">
                Full reading history <ArrowRight size={15} />
              </Link>
            )}
          </div>
          {continueReading.length > 0 ? (
            <div className="continue-grid">
              {continueReading.map((item) => (
                <ArticleCard key={`${item.slug}-${item.lastReadAt}`} article={item} variant="continue" progress={item.progress} saved={item.saved} />
              ))}
            </div>
          ) : (
            <div className="empty-panel empty-panel-row">
              <div className="empty-icon">
                <BookOpen size={24} />
              </div>
              <div>
                <h3>Your next story is waiting</h3>
                <p>
                  Open any article and CurioRead remembers your level and your place.{" "}
                  {!user && "No account needed to start. Make one later and your progress comes with you."}
                </p>
              </div>
              <a href="#today" className="btn btn-secondary btn-sm">
                Find a story
              </a>
            </div>
          )}
        </section>

        <section className="section" id="categories">
          <div className="section-head">
            <div>
              <span className="section-eyebrow">Follow your curiosity</span>
              <h2 className="section-title">Explore by Category</h2>
              <p className="section-sub">{CATEGORIES.length} worlds to wander through. Start anywhere.</p>
            </div>
          </div>
          <div className="category-grid">
            {(data?.categories ?? CATEGORIES.map((c) => ({ ...c, count: 0 }))).map((cat, index) => (
              <Link
                key={cat.slug}
                href={`/category/${cat.slug}`}
                className="category-tile"
                style={{ "--cat": cat.color, "--delay": `${index * 40}ms` } as React.CSSProperties}
              >
                <div className="category-top">
                  <span className="category-mark">{String(index + 1).padStart(2, "0")}</span>
                  <span className="category-count">{cat.count} {cat.count === 1 ? "story" : "stories"}</span>
                </div>
                <h3>{cat.name}</h3>
                <p>{cat.tagline}</p>
                <span className="category-blurb">{cat.blurb}</span>
                <span className="category-go">
                  Explore {cat.name} <ArrowRight size={16} />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {saved.length > 0 && (
          <section className="section" id="saved">
            <div className="section-head">
              <div>
                <span className="section-eyebrow">For later</span>
                <h2 className="section-title">Saved Articles</h2>
              </div>
              <Link href="/library" className="link-arrow">
                Manage saved stories <ArrowRight size={15} />
              </Link>
            </div>
            <div className="saved-grid">
              {saved.map((item) => (
                <ArticleCard key={`saved-${item.slug}`} article={item} variant="compact" showSummary={false} saved />
              ))}
            </div>
          </section>
        )}

        <section className="section" id="recommended">
          <div className="section-head">
            <div>
              <span className="section-eyebrow">{user ? "Chosen for your next break" : "Reader favourites"}</span>
              <h2 className="section-title">{user ? "Recommended for You" : "Worth Your Next Coffee Break"}</h2>
              <p className="section-sub">
                {user && user.favoriteCategories.length > 0
                  ? "A mix of your favourite categories and stories you have not opened yet."
                  : "Curious reads our readers keep coming back to."}
              </p>
            </div>
            <Link href="/library" className="link-arrow">
              Browse all stories <ArrowRight size={15} />
            </Link>
          </div>
          {loading ? (
            <div className="cards-grid">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="skeleton skeleton-card" />
              ))}
            </div>
          ) : (
            <div className="cards-grid">
              {(data?.recommended ?? []).map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          )}
        </section>

        <section className="section how-section">
          <div className="how-card">
            <div className="how-intro">
              <span className="section-eyebrow">A calmer way to read</span>
              <h2 className="section-title">Little helps, right when you need them.</h2>
            </div>
            <div className="how-steps">
              <div className="how-step">
                <span className="how-icon"><Layers size={21} /></span>
                <h3>Switch levels in one tap</h3>
                <p>Move between A1 and C2 without losing your place. The facts stay the same.</p>
              </div>
              <div className="how-step">
                <span className="how-icon"><Sparkles size={21} /></span>
                <h3>Tap a word. Get it simply.</h3>
                <p>Each hard word opens a card with an easy explanation, an example, and its sound.</p>
              </div>
              <div className="how-step">
                <span className="how-icon"><Headphones size={21} /></span>
                <h3>Listen and remember</h3>
                <p>Hear any article read aloud, save words, and review them with short flashcards.</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
