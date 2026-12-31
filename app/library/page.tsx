"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Brain,
  CalendarDays,
  Clock,
  Compass,
  Flame,
  Library,
  Sparkles,
  Trash2,
} from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import { coverUrl } from "@/components/ArticleCard";
import { useApp } from "@/components/Providers";
import { api, formatDate, pct } from "@/lib/client";
import { CATEGORIES, LEVELS, getCategory, type Level } from "@/lib/constants";
import {
  clearGuestHistory,
  deleteGuestHistory,
  getGuestHistory,
  getGuestState,
  getGuestWords,
  localDay,
  updateGuestHistory,
} from "@/lib/guest";
import type { HistoryItemDTO, HistoryStatsDTO } from "@/lib/types";

type StatusFilter = "all" | "completed" | "progress" | "saved";
type DateFilter = "all" | "today" | "7" | "30";

function guestStats(items: HistoryItemDTO[]): HistoryStatsDTO {
  const state = getGuestState();
  const seconds = Object.values(state.secondsByDay).reduce((a, b) => a + b, 0);
  const todaySeconds = state.secondsByDay[localDay()] ?? 0;
  const counts = new Map<string, number>();
  for (const h of items) counts.set(h.category, (counts.get(h.category) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const thisWeek = items.filter((h) => new Date(h.firstReadAt) >= monday).length;
  const days = new Set<string>();
  for (const h of items) {
    const d = new Date(h.lastReadAt);
    days.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }
  let streak = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (!days.has(key(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(key(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  const words = getGuestWords().length;
  const categoryCount = counts.size;
  return {
    articlesRead: items.length,
    completed: items.filter((h) => h.completed).length,
    minutes: Math.round(seconds / 60),
    todayMinutes: Math.round(todaySeconds / 60),
    topCategory: top ? { slug: top[0], name: getCategory(top[0])?.name ?? top[0], count: top[1] } : null,
    thisWeek,
    streak,
    totalWords: words,
    levelSuggestion: null,
    badges: [
      { id: "first", name: "First Chapter", description: "Open your first article", earned: items.length >= 1, icon: "book" },
      { id: "ten", name: "Bookworm", description: "Read 10 articles", earned: items.length >= 10, icon: "library" },
      { id: "explorer", name: "Explorer", description: "Read from 3 categories", earned: categoryCount >= 3, icon: "compass" },
      { id: "streak7", name: "Week of Wonder", description: "Read 7 days in a row", earned: streak >= 7, icon: "flame" },
      { id: "words25", name: "Word Collector", description: "Save 25 words", earned: words >= 25, icon: "sparkles" },
      { id: "review10", name: "Memory Keeper", description: "Review 10 flashcards", earned: false, icon: "brain" },
    ],
  };
}

const BADGE_ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  book: BookOpen,
  library: Library,
  compass: Compass,
  flame: Flame,
  sparkles: Sparkles,
  brain: Brain,
};

export default function LibraryPage() {
  const { user, authLoading, dataVersion, bumpData, toast, updateUser } = useApp();
  const [items, setItems] = useState<HistoryItemDTO[]>([]);
  const [stats, setStats] = useState<HistoryStatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [levelFilter, setLevelFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [changingLevel, setChangingLevel] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (user) {
        const [h, me] = await Promise.all([
          api<{ items: HistoryItemDTO[] }>("/api/me/history"),
          api<{ user: typeof user; stats: HistoryStatsDTO }>("/api/me"),
        ]);
        setItems(h.items);
        setStats(me.stats);
      } else {
        const guest = getGuestHistory();
        setItems(guest);
        setStats(guestStats(guest));
      }
    } catch (e) {
      toast((e as Error).message || "Could not load your reading history.", "error");
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    if (authLoading) return;
    void load();
  }, [authLoading, load, dataVersion]);

  const filtered = useMemo(() => {
    const now = Date.now();
    return items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (levelFilter !== "all" && item.lastLevel !== levelFilter) return false;
      if (statusFilter === "completed" && !item.completed) return false;
      if (statusFilter === "progress" && item.completed) return false;
      if (statusFilter === "saved" && !item.saved) return false;
      if (dateFilter !== "all") {
        const t = new Date(item.lastReadAt).getTime();
        if (dateFilter === "today") {
          const d = new Date(item.lastReadAt);
          if (localDay(d) !== localDay()) return false;
        } else {
          const days = Number(dateFilter);
          if (now - t > days * 86_400_000) return false;
        }
      }
      return true;
    });
  }, [items, categoryFilter, levelFilter, dateFilter, statusFilter]);

  const hasFilters = categoryFilter !== "all" || levelFilter !== "all" || dateFilter !== "all" || statusFilter !== "all";

  const resetFilters = () => {
    setCategoryFilter("all");
    setLevelFilter("all");
    setDateFilter("all");
    setStatusFilter("all");
  };

  const toggleSaved = async (item: HistoryItemDTO) => {
    const next = !item.saved;
    if (user) {
      try {
        await api(`/api/me/history/${item.id}`, { method: "PATCH", json: { saved: next } });
        setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, saved: next } : x)));
        bumpData();
        toast(next ? "Saved for later." : "Removed from saved articles.", "success");
      } catch (e) {
        toast((e as Error).message || "Could not update this story.", "error");
      }
    } else {
      updateGuestHistory(item.slug, { saved: next });
      setItems(getGuestHistory());
      toast(next ? "Saved on this device." : "Removed from saved articles.", "success");
    }
  };

  const removeEntry = async (item: HistoryItemDTO) => {
    if (user) {
      try {
        await api(`/api/me/history/${item.id}`, { method: "DELETE" });
        const fresh = await api<{ items: HistoryItemDTO[] }>("/api/me/history");
        const me = await api<{ stats: HistoryStatsDTO }>("/api/me");
        setItems(fresh.items);
        setStats(me.stats);
        bumpData();
        toast("History entry deleted.", "success");
      } catch (e) {
        toast((e as Error).message || "Could not delete this entry.", "error");
      }
    } else {
      deleteGuestHistory(item.slug);
      const guest = getGuestHistory();
      setItems(guest);
      setStats(guestStats(guest));
      toast("History entry deleted from this device.", "success");
    }
  };

  const clearAll = async () => {
    setClearing(true);
    try {
      if (user) {
        await api("/api/me/history", { method: "DELETE" });
        const me = await api<{ stats: HistoryStatsDTO }>("/api/me");
        setItems([]);
        setStats(me.stats);
        bumpData();
      } else {
        clearGuestHistory();
        const guest = getGuestHistory();
        setItems(guest);
        setStats(guestStats(guest));
      }
      setConfirmClear(false);
      toast(user ? "Reading history cleared." : "Reading history cleared on this device.", "success");
    } catch (e) {
      toast((e as Error).message || "Could not clear your history.", "error");
    } finally {
      setClearing(false);
    }
  };

  const applySuggestedLevel = async (level: Level) => {
    if (!user) return;
    setChangingLevel(true);
    try {
      const { user: fresh } = await api<{ user: typeof user }>("/api/me", { method: "PATCH", json: { readingLevel: level } });
      updateUser(fresh!);
      toast(`Your default reading level is now ${level}.`, "success");
    } catch (e) {
      toast((e as Error).message || "Could not change your level.", "error");
    } finally {
      setChangingLevel(false);
    }
  };

  const showInitialSkeleton = loading && items.length === 0;
  const todayGoal = stats?.todayMinutes ?? 0;

  return (
    <div className="container page-shell library-page">
      <header className="page-head">
        <div>
          <span className="section-eyebrow">My Reading</span>
          <h1>Reading history</h1>
          <p>Every story you open, the level you read it at, and the place you stopped. Pick up right where you left off.</p>
        </div>
        <Link href="/#today" className="btn btn-primary">
          Find your next story <ArrowRight size={17} />
        </Link>
      </header>

      {!user && !authLoading && (
        <div className="guest-banner">
          <div className="guest-banner-icon">
            <BookmarkCheck size={20} />
          </div>
          <div>
            <strong>You are reading as a guest.</strong>
            <p>
              This page shows what you have read on this device. Create a free account and your history, saved words, and
              streak move with you.
            </p>
          </div>
          <Link href="/signup" className="btn btn-primary btn-sm">
            Save my progress
          </Link>
        </div>
      )}

      {showInitialSkeleton ? (
        <div className="stats-grid">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton" style={{ height: 126 }} />
          ))}
        </div>
      ) : (
        stats && (
          <>
            <section className="stats-grid" aria-label="Reading statistics">
              <div className="stat-card">
                <span className="stat-icon"><BookOpen size={19} /></span>
                <strong>{stats.completed}</strong>
                <span>articles completed</span>
              </div>
              <div className="stat-card">
                <span className="stat-icon"><Clock size={19} /></span>
                <strong>{stats.minutes}<small> min</small></strong>
                <span>{todayGoal} min today</span>
              </div>
              <div className="stat-card">
                <span className="stat-icon"><Compass size={19} /></span>
                <strong className="stat-text">{stats.topCategory?.name ?? "—"}</strong>
                <span>{stats.topCategory ? `${stats.topCategory.count} ${stats.topCategory.count === 1 ? "story" : "stories"} in this category` : "Your top category"}</span>
              </div>
              <div className="stat-card">
                <span className="stat-icon"><CalendarDays size={19} /></span>
                <strong>{stats.thisWeek}</strong>
                <span>stories this week</span>
              </div>
              <div className="stat-card stat-streak">
                <span className="stat-icon"><Flame size={19} /></span>
                <strong>{stats.streak}<small> {stats.streak === 1 ? "day" : "days"}</small></strong>
                <span>current reading streak</span>
              </div>
            </section>

            {stats.levelSuggestion && (
              <div className="suggestion-banner">
                <div className="suggestion-icon"><Sparkles size={20} /></div>
                <div>
                  <strong>A small suggestion</strong>
                  <p>{stats.levelSuggestion.message}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-navy btn-sm"
                  onClick={() => applySuggestedLevel(stats.levelSuggestion!.level)}
                  disabled={changingLevel || !user}
                >
                  Make {stats.levelSuggestion.level} my default
                </button>
              </div>
            )}

            <div className="badges-row" aria-label="Badges">
              {stats.badges.map((b) => {
                const Icon = BADGE_ICONS[b.icon] ?? Sparkles;
                return (
                  <span key={b.id} className={`badge-chip ${b.earned ? "earned" : "locked"}`} title={b.description}>
                    <Icon size={15} />
                    <span>{b.name}</span>
                  </span>
                );
              })}
            </div>
          </>
        )
      )}

      <section className="history-section" aria-labelledby="history-title">
        <div className="history-head">
          <div>
            <h2 className="section-title" id="history-title" style={{ fontSize: "1.6rem" }}>
              Your stories
            </h2>
            <p className="section-sub">
              {loading ? "Loading…" : `${filtered.length} of ${items.length} ${items.length === 1 ? "entry" : "entries"} shown`}
            </p>
          </div>
          {items.length > 0 && (
            <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => setConfirmClear(true)}>
              <Trash2 size={15} /> Clear history
            </button>
          )}
        </div>

        <div className="filter-bar" role="search" aria-label="Filter reading history">
          <label className="filter-field">
            <span>Category</span>
            <select className="select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="filter-field">
            <span>Level read</span>
            <select className="select" value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
              <option value="all">All levels</option>
              {LEVELS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="filter-field">
            <span>Date</span>
            <select className="select" value={dateFilter} onChange={(e) => setDateFilter(e.target.value as DateFilter)}>
              <option value="all">Any time</option>
              <option value="today">Today</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
            </select>
          </label>
          <label className="filter-field">
            <span>Status</span>
            <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}>
              <option value="all">All stories</option>
              <option value="completed">Completed</option>
              <option value="progress">In progress</option>
              <option value="saved">Saved</option>
            </select>
          </label>
          {hasFilters && (
            <button type="button" className="btn btn-ghost btn-sm filter-reset" onClick={resetFilters}>
              Reset filters
            </button>
          )}
        </div>

        {showInitialSkeleton ? (
          <div className="history-list">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton" style={{ height: 128 }} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="empty-panel">
            <BookOpen size={28} />
            <h3>Your reading history is empty</h3>
            <p>Open any story and it will appear here with your level, progress, and place. No account needed to try.</p>
            <Link href="/#today" className="btn btn-primary" style={{ marginTop: 8 }}>
              Browse today&apos;s stories
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-panel">
            <Compass size={28} />
            <h3>No stories match these filters</h3>
            <p>Try a different category, level, date, or status.</p>
            <button type="button" className="btn btn-secondary" style={{ marginTop: 8 }} onClick={resetFilters}>
              Reset filters
            </button>
          </div>
        ) : (
          <div className="history-list">
            {filtered.map((item) => {
              const cat = getCategory(item.category);
              const isDone = item.completed || item.progress >= 0.92;
              return (
                <article key={item.id} className="history-row" style={{ "--cat": cat?.color ?? "#1B2A4A" } as React.CSSProperties}>
                  <Link href={`/article/${item.slug}`} className="history-cover" aria-hidden="true" tabIndex={-1}>
                    <img src={coverUrl(item.slug)} alt="" loading="lazy" />
                  </Link>
                  <div className="history-info">
                    <div className="meta-row">
                      <span className="cat-text">{cat?.name}</span>
                      <span className="dot" />
                      <span>Read at {item.lastLevel}</span>
                      <span className="dot" />
                      <span>{formatDate(item.lastReadAt)}</span>
                      <span className={`status-pill ${isDone ? "done" : "open"}`}>{isDone ? "Completed" : "In progress"}</span>
                      {item.saved && (
                        <span className="status-pill saved">
                          <Bookmark size={11} fill="currentColor" /> Saved
                        </span>
                      )}
                    </div>
                    <h3>
                      <Link href={`/article/${item.slug}`}>{item.title}</Link>
                    </h3>
                    <div className="history-progress">
                      <div className="progress-track">
                        <span style={{ width: `${pct(isDone ? 1 : item.progress)}%` }} />
                      </div>
                      <span>{pct(isDone ? 1 : item.progress)}%</span>
                    </div>
                  </div>
                  <div className="history-actions">
                    <Link href={`/article/${item.slug}`} className="btn btn-primary btn-sm">
                      {isDone ? "Read again" : item.progress > 0.015 ? "Continue" : "Open"} <ArrowRight size={15} />
                    </Link>
                    <button
                      type="button"
                      className={`icon-btn ${item.saved ? "is-saved" : ""}`}
                      onClick={() => toggleSaved(item)}
                      aria-label={item.saved ? `Remove ${item.title} from saved` : `Save ${item.title}`}
                      title={item.saved ? "Remove from saved" : "Save for later"}
                    >
                      {item.saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger-hover"
                      onClick={() => removeEntry(item)}
                      aria-label={`Delete history entry for ${item.title}`}
                      title="Delete this entry"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmModal
        open={confirmClear}
        title="Clear your whole reading history?"
        description={
          <p>
            This removes every history entry, saved-article mark, and reading position {user ? "from your account" : "from this device"}. Your word list and
            tracked reading minutes stay. This cannot be undone.
          </p>
        }
        confirmLabel="Clear history"
        danger
        loading={clearing}
        onCancel={() => setConfirmClear(false)}
        onConfirm={clearAll}
      />
    </div>
  );
}
