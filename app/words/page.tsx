"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  Check,
  ExternalLink,
  Flame,
  Search,
  StickyNote,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { useApp } from "@/components/Providers";
import { api, formatDate } from "@/lib/client";
import { getGuestLevel, getGuestWords, deleteGuestWord, updateGuestWord, type GuestWord } from "@/lib/guest";
import { definitionForReader } from "@/lib/levels";
import type { Level } from "@/lib/constants";
import type { UserWordDTO } from "@/lib/types";

type Status = "new" | "learning" | "known";
type StatusFilter = "all" | Status;
type SortKey = "newest" | "alpha";

const STATUS_LABEL: Record<Status, string> = { new: "New", learning: "Learning", known: "Known" };

function guestWordToDTO(w: GuestWord, index: number): UserWordDTO {
  return {
    id: -(index + 1),
    wordId: w.wordId,
    word: w.word,
    wordKey: w.wordKey,
    definitions: w.definitions,
    example: w.example,
    status: w.status,
    note: w.note,
    sourceArticleId: null,
    sourceTitle: w.sourceTitle,
    sourceSlug: w.sourceSlug,
    sourceCategory: w.sourceCategory,
    savedAt: w.savedAt,
    dueAt: w.savedAt,
    intervalDays: 0,
    repetitions: 0,
  };
}

export default function WordsPage() {
  const { user, authLoading, dataVersion, toast, bumpData } = useApp();
  const [words, setWords] = useState<UserWordDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [speaking, setSpeaking] = useState<string | null>(null);

  const readerLevel: Level = user?.readingLevel ?? (typeof window !== "undefined" ? getGuestLevel() : "B1");

  const loadGuest = useCallback(() => {
    setWords(getGuestWords().map(guestWordToDTO));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (user) {
        const res = await api<{ words: UserWordDTO[] }>("/api/me/words");
        setWords(res.words);
      } else {
        loadGuest();
      }
    } catch (e) {
      toast((e as Error).message || "Could not load your word list.", "error");
    } finally {
      setLoading(false);
    }
  }, [user, loadGuest, toast]);

  useEffect(() => {
    if (authLoading) return;
    void load();
  }, [authLoading, load, dataVersion]);

  const counts = useMemo(() => {
    const c = { all: words.length, new: 0, learning: 0, known: 0 };
    for (const w of words) c[w.status] += 1;
    return c;
  }, [words]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = words.filter((w) => {
      if (statusFilter !== "all" && w.status !== statusFilter) return false;
      if (q && !`${w.word} ${w.definitions.A1 ?? ""} ${w.note} ${w.sourceTitle ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sort === "alpha") list.sort((a, b) => a.word.localeCompare(b.word));
    else list.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
    return list;
  }, [words, search, statusFilter, sort]);

  const changeStatus = async (w: UserWordDTO, status: Status) => {
    if (status === w.status) return;
    setWords((prev) => prev.map((x) => (x.id === w.id ? { ...x, status } : x)));
    try {
      if (user) {
        await api(`/api/me/words/${w.id}`, { method: "PATCH", json: { status } });
      } else {
        updateGuestWord(w.wordKey, { status });
      }
    } catch (e) {
      setWords((prev) => prev.map((x) => (x.id === w.id ? { ...x, status: w.status } : x)));
      toast((e as Error).message || "Could not update this word.", "error");
    }
  };

  const saveNote = async (w: UserWordDTO) => {
    try {
      if (user) {
        await api(`/api/me/words/${w.id}`, { method: "PATCH", json: { note: w.note } });
      } else {
        updateGuestWord(w.wordKey, { note: w.note });
      }
    } catch (e) {
      toast((e as Error).message || "Could not save your note.", "error");
    }
  };

  const removeWord = async (w: UserWordDTO) => {
    const previous = words;
    setWords((prev) => prev.filter((x) => x.id !== w.id));
    try {
      if (user) {
        await api(`/api/me/words/${w.id}`, { method: "DELETE" });
        bumpData();
      } else {
        deleteGuestWord(w.wordKey);
      }
      toast(`“${w.word}” removed from your word list.`, "success");
    } catch (e) {
      setWords(previous);
      toast((e as Error).message || "Could not remove this word.", "error");
    }
  };

  const speak = (w: UserWordDTO) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast("This browser does not support pronunciation audio.", "info");
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(w.word);
    u.lang = "en-US";
    u.rate = 0.82;
    const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
    const voice = voices.find((v) => /Google US English|Samantha|Microsoft Aria|Microsoft Jenny/i.test(v.name)) ?? voices[0];
    if (voice) u.voice = voice;
    setSpeaking(w.wordKey);
    u.onend = () => setSpeaking(null);
    u.onerror = () => setSpeaking(null);
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="container page-shell words-page">
      <header className="page-head">
        <div>
          <span className="section-eyebrow">Your notebook</span>
          <h1>Word list</h1>
          <p>Words you tapped and saved. Each explanation is written one step simpler than the story you were reading, so it is always easy to understand.</p>
        </div>
        {user ? (
          <Link href="/flashcards" className="btn btn-primary">
            <Flame size={17} /> Review with flashcards
          </Link>
        ) : (
          <Link href="/signup" className="btn btn-primary">
            Save words across devices <ArrowRight size={17} />
          </Link>
        )}
      </header>

      {!user && !authLoading && (
        <div className="guest-banner">
          <div className="guest-banner-icon">
            <Bookmark size={20} />
          </div>
          <div>
            <strong>Your words are saved on this device.</strong>
            <p>Create a free account to keep your word list, add notes and statuses, and review words with daily flashcards.</p>
          </div>
          <Link href="/signup" className="btn btn-primary btn-sm">
            Create account
          </Link>
        </div>
      )}

      <div className="word-summary-row">
        <div className="word-count-pills" role="tablist" aria-label="Filter words by status">
          {(["all", "new", "learning", "known"] as StatusFilter[]).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={statusFilter === s}
              className={`status-tab ${statusFilter === s ? "active" : ""}`}
              onClick={() => setStatusFilter(s)}
            >
              {s === "all" ? "All words" : STATUS_LABEL[s]}
              <span>{counts[s]}</span>
            </button>
          ))}
        </div>
        <div className="word-tools">
          <div className="input-icon-wrap word-search">
            <Search size={17} />
            <input
              type="search"
              className="input"
              placeholder="Search words, notes, stories…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search word list"
            />
            {search && (
              <button type="button" className="search-clear" onClick={() => setSearch("")} aria-label="Clear search">
                <X size={15} />
              </button>
            )}
          </div>
          <select className="select word-sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort words">
            <option value="newest">Newest first</option>
            <option value="alpha">A–Z</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="words-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: 280 }} />
          ))}
        </div>
      ) : words.length === 0 ? (
        <div className="empty-panel">
          <Bookmark size={28} />
          <h3>Your word list is empty</h3>
          <p>Open a story, turn on hints, and tap any underlined word. Tap “Save word” on the card and it will wait for you here.</p>
          <Link href="/#today" className="btn btn-primary" style={{ marginTop: 8 }}>
            Find a story to read
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-panel">
          <Search size={28} />
          <h3>No words match</h3>
          <p>Try another search or choose a different status.</p>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginTop: 8 }}
            onClick={() => {
              setSearch("");
              setStatusFilter("all");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="words-grid">
          {filtered.map((w) => (
            <article key={w.wordKey} className={`word-item status-${w.status}`}>
              <div className="word-item-head">
                <div>
                  <h3>{w.word}</h3>
                  <span className="word-saved-date">Saved {formatDate(w.savedAt)}</span>
                </div>
                <div className="word-item-actions">
                  <button
                    type="button"
                    className={`icon-btn sound-btn ${speaking === w.wordKey ? "speaking" : ""}`}
                    onClick={() => speak(w)}
                    aria-label={`Hear the pronunciation of ${w.word}`}
                    title="Hear pronunciation"
                  >
                    <Volume2 size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger-hover"
                    onClick={() => removeWord(w)}
                    aria-label={`Delete ${w.word} from your word list`}
                    title="Delete word"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>

              <p className="word-item-def">{definitionForReader(w.definitions, readerLevel)}</p>
              <div className="word-item-example">
                <span>Example</span>
                <p>“{w.example}”</p>
              </div>

              <div className="word-status-row" role="group" aria-label={`Status for ${w.word}`}>
                {(["new", "learning", "known"] as Status[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`status-btn ${s} ${w.status === s ? "active" : ""}`}
                    onClick={() => changeStatus(w, s)}
                    aria-pressed={w.status === s}
                  >
                    {s === "known" && <Check size={13} />}
                    {STATUS_LABEL[s]}
                  </button>
                ))}
              </div>

              <div className="word-note">
                <StickyNote size={15} />
                <textarea
                  rows={1}
                  placeholder="Add a note for yourself…"
                  value={w.note}
                  maxLength={500}
                  aria-label={`Note for ${w.word}`}
                  onChange={(e) => {
                    const value = e.target.value;
                    setWords((prev) => prev.map((x) => (x.id === w.id ? { ...x, note: value } : x)));
                  }}
                  onBlur={() => saveNote(w)}
                />
              </div>

              {w.sourceSlug && (
                <Link href={`/article/${w.sourceSlug}`} className="word-source">
                  <ExternalLink size={14} />
                  <span>
                    From <strong>{w.sourceTitle ?? "a story"}</strong>
                  </span>
                </Link>
              )}
            </article>
          ))}
        </div>
      )}

      {user && words.length > 0 && (
        <div className="words-footer-cta">
          <div>
            <span className="section-eyebrow">Remember them for good</span>
            <h3>A few minutes of flashcards keeps new words fresh.</h3>
          </div>
          <Link href="/flashcards" className="btn btn-primary">
            <Sparkles size={17} /> Start today&apos;s review
          </Link>
        </div>
      )}
    </div>
  );
}
