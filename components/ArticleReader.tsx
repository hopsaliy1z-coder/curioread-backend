"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Ear,
  Eye,
  EyeOff,
  Headphones,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { useApp } from "./Providers";
import ArticleCard, { coverUrl, kindLabel } from "./ArticleCard";
import { api, formatDate } from "@/lib/client";
import { getCategory, LEVELS, LEVEL_INFO, SPEEDS, type Level } from "@/lib/constants";
import { definitionForReader, formatMinutes } from "@/lib/levels";
import {
  addGuestSeconds,
  getGuestHistory,
  getGuestLevel,
  getGuestWords,
  getHintMode,
  recordGuestOpen,
  saveGuestWord,
  setGuestLevel,
  setHintMode,
  updateGuestHistory,
} from "@/lib/guest";
import type { ArticleDTO, ArticleSummaryDTO, UserStateDTO, VocabDTO } from "@/lib/types";

interface ArticleResponse {
  article: ArticleDTO;
  userState: UserStateDTO | null;
  savedWordKeys: string[];
}

type TtsState = "idle" | "playing" | "paused";

const DICT_CACHE_KEY = "curioread_dict_cache_v1";
const DICT_CACHE_TTL = 30 * 24 * 60 * 60 * 1000;

type DictCacheValue = { word: string; phonetic?: string; definition: string; example?: string } | null;

function readDictCache(): Record<string, { value: DictCacheValue; cachedAt: number }> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DICT_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeDictCache(word: string, value: DictCacheValue) {
  if (typeof window === "undefined") return;
  try {
    const cache = readDictCache();
    cache[word] = { value, cachedAt: Date.now() };
    // Keep the cache small: drop the oldest entries above 500.
    const keys = Object.keys(cache);
    if (keys.length > 500) {
      keys
        .sort((a, b) => cache[a].cachedAt - cache[b].cachedAt)
        .slice(0, keys.length - 500)
        .forEach((k) => delete cache[k]);
    }
    window.localStorage.setItem(DICT_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage errors; the dictionary still works without caching.
  }
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function candidateKeys(raw: string): string[] {
  const w = raw.toLowerCase().replace(/[’]/g, "'").replace(/^'+|'+$/g, "");
  const out = new Set<string>([w]);
  if (w.endsWith("'s")) out.add(w.slice(0, -2));
  const rules: [RegExp, string][] = [
    [/ies$/, "y"],
    [/ied$/, "y"],
    [/ing$/, "e"],
    [/ing$/, ""],
    [/ed$/, "e"],
    [/ed$/, ""],
    [/es$/, ""],
    [/s$/, ""],
    [/d$/, ""],
  ];
  for (const [re, rep] of rules) {
    if (re.test(w)) out.add(w.replace(re, rep));
  }
  // doubled consonant before -ed / -ing, e.g. "stopped" -> "stop"
  const doubled = w.match(/^(.*?)([a-z])\2(ed|ing)$/);
  if (doubled) out.add(doubled[1] + doubled[2]);
  return [...out].filter((k) => k.length >= 2);
}

export default function ArticleReader({ slug }: { slug: string }) {
  const { user, authLoading, toast } = useApp();
  const [article, setArticle] = useState<ArticleDTO | null>(null);
  const [related, setRelated] = useState<ArticleSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeLevel, setActiveLevel] = useState<Level>("B1");
  const [hintMode, setHintModeState] = useState(true);
  const [saved, setSaved] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set());
  const [selectedWord, setSelectedWord] = useState<VocabDTO | null>(null);
  const [dictWord, setDictWord] = useState<string | null>(null);
  const [dictLoading, setDictLoading] = useState(false);
  const [dictEntry, setDictEntry] = useState<{ word: string; phonetic?: string; definition: string; example?: string } | null>(null);
  const [dictError, setDictError] = useState<string | null>(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [resumed, setResumed] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizChecked, setQuizChecked] = useState(false);

  const [ttsState, setTtsState] = useState<TtsState>("idle");
  const [speed, setSpeed] = useState<number>(1);
  const [audioSupported, setAudioSupported] = useState(true);

  // Refs used by timers and scroll listeners.
  const articleRef = useRef<ArticleDTO | null>(null);
  const levelRef = useRef<Level>("B1");
  const userRef = useRef(user);
  const progressRef = useRef(0); // furthest progress (0..1)
  const positionRef = useRef(0); // current scroll position (0..100)
  const lastSentRef = useRef(0);
  const restoringRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const savedKeysRef = useRef<Set<string>>(new Set());
  const hintInitialised = useRef(false);
  const ttsRef = useRef<{ index: number; baseIndex: number; active: boolean; rate: number; session: number }>({
    index: 0,
    baseIndex: 0,
    active: false,
    rate: 1,
    session: 0,
  });

  userRef.current = user;
  articleRef.current = article;
  levelRef.current = activeLevel;
  savedKeysRef.current = savedKeys;

  const activeVersion = useMemo(() => {
    if (!article) return null;
    return article.versions.find((v) => v.level === activeLevel) ?? article.versions[0] ?? null;
  }, [article, activeLevel]);

  const paragraphs = useMemo(() => {
    if (!activeVersion) return [] as string[];
    return activeVersion.body.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  }, [activeVersion]);

  const vocabLookup = useMemo(() => {
    const map = new Map<string, VocabDTO>();
    for (const v of article?.vocab ?? []) map.set(v.wordKey, v);
    return map;
  }, [article]);

  const stopTts = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    ttsRef.current.active = false;
    ttsRef.current.session += 1;
    window.speechSynthesis.cancel();
    setTtsState("idle");
  }, []);

  // ---------- Load the article ----------
  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setLoading(true);
    setError(null);
    setResumed(false);
    setQuizAnswers({});
    setQuizChecked(false);
    setSelectedWord(null);
    setRelated([]);

    api<ArticleResponse>(`/api/articles/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!active) return;
        const a = res.article;
        setArticle(a);
        articleRef.current = a;

        const loggedIn = !!userRef.current;
        const preferred = loggedIn ? userRef.current!.readingLevel : getGuestLevel();
        const level: Level = a.versions.some((v) => v.level === preferred)
          ? preferred
          : a.versions.some((v) => v.level === "B1")
            ? "B1"
            : a.versions[0]?.level ?? "B1";
        setActiveLevel(level);
        levelRef.current = level;

        if (!hintInitialised.current) {
          setHintModeState(getHintMode());
          hintInitialised.current = true;
        }

        const guestEntry = loggedIn ? null : getGuestHistory().find((h) => h.slug === slug) ?? null;
        const state = res.userState;
        const initSaved = loggedIn ? !!state?.saved : !!guestEntry?.saved;
        const initCompleted = loggedIn ? !!state?.completed : !!guestEntry?.completed;
        const initProgress = loggedIn ? state?.progress ?? 0 : guestEntry?.progress ?? 0;
        const initPosition = loggedIn ? state?.position ?? 0 : guestEntry?.position ?? 0;
        setSaved(initSaved);
        setCompleted(initCompleted);
        progressRef.current = initProgress;
        positionRef.current = initPosition;
        lastSentRef.current = initPosition;
        setScrollPct(initPosition);

        const keys = new Set<string>(loggedIn ? res.savedWordKeys : getGuestWords().map((w) => w.wordKey));
        setSavedKeys(keys);
        savedKeysRef.current = keys;

        // Record that the article was opened, at the reader's level.
        if (loggedIn) {
          api(`/api/me/history/${a.id}`, { method: "PATCH", json: { level } }).catch(() => {});
        } else {
          recordGuestOpen(a, level);
        }

        // Restore the saved place.
        const shouldResume = !initCompleted && initProgress >= 0.02 && initPosition >= 4 && initPosition <= 88;
        if (shouldResume) {
          restoringRef.current = true;
          window.setTimeout(() => {
            if (!active) return;
            const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            window.scrollTo({ top: (maxScroll * initPosition) / 100, behavior: "smooth" });
            setResumed(true);
            window.setTimeout(() => {
              restoringRef.current = false;
              lastSentRef.current = initPosition;
            }, 900);
          }, 380);
        } else {
          restoringRef.current = false;
          window.scrollTo({ top: 0, behavior: "auto" });
        }

        // Load a few related stories.
        api<{ articles: ArticleSummaryDTO[] }>(`/api/articles?category=${a.category}&limit=6`)
          .then((r) => {
            if (active) setRelated(r.articles.filter((x) => x.id !== a.id).slice(0, 3));
          })
          .catch(() => {});
      })
      .catch((e) => {
        if (active) setError((e as Error).message || "This article could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, authLoading]);

  useEffect(() => {
    setAudioSupported(typeof window !== "undefined" && "speechSynthesis" in window);
  }, []);

  // ---------- Persist reading progress ----------
  const persistProgress = useCallback((position: number, progress: number) => {
    const a = articleRef.current;
    if (!a) return;
    const currentUser = userRef.current;
    if (currentUser) {
      api(`/api/me/history/${a.id}`, {
        method: "PATCH",
        json: { position, progress, level: levelRef.current },
      }).catch(() => {});
    } else {
      updateGuestHistory(a.slug, { position, progress, lastLevel: levelRef.current });
    }
  }, []);

  const flushNow = useCallback(() => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    persistProgress(positionRef.current, progressRef.current);
  }, [persistProgress]);

  // Scroll listener: update the progress display and save the place.
  useEffect(() => {
    if (!article) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
        setScrollPct(Math.round(pct));
        if (restoringRef.current) return;
        positionRef.current = pct;
        if (pct / 100 > progressRef.current) progressRef.current = pct / 100;
        if (Math.abs(pct - lastSentRef.current) < 1.2) return;
        lastSentRef.current = pct;
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => {
          saveTimerRef.current = null;
          persistProgress(positionRef.current, progressRef.current);
        }, 800);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [article, persistProgress]);

  // Save on unmount.
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      const a = articleRef.current;
      if (!a) return;
      const payload = { position: positionRef.current, progress: progressRef.current, level: levelRef.current };
      if (userRef.current) {
        fetch(`/api/me/history/${a.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(() => {});
      } else {
        updateGuestHistory(a.slug, payload);
      }
    };
  }, []);

  // Count reading time while the article is open and visible.
  useEffect(() => {
    if (!article) return;
    let pending = 0;
    const flushTime = (seconds: number) => {
      if (seconds <= 0) return;
      if (userRef.current) {
        fetch("/api/me/reading-time", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seconds, articleId: article.id }),
          keepalive: true,
        }).catch(() => {});
      } else {
        addGuestSeconds(seconds);
      }
    };
    const tick = window.setInterval(() => {
      if (document.visibilityState === "visible" && window.scrollY > 40) {
        pending += 15;
        if (pending >= 15) {
          flushTime(pending);
          pending = 0;
        }
      }
    }, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && pending > 0) {
        flushTime(pending);
        pending = 0;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisibility);
      if (pending > 0) flushTime(pending);
    };
  }, [article]);

  // Stop speech synthesis on unmount or when the level changes.
  useEffect(() => {
    return () => {
      ttsRef.current.active = false;
      ttsRef.current.session += 1;
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    if (ttsRef.current.active) {
      stopTts();
      toast("Audio stopped because the reading level changed.", "info");
    }
    setSelectedWord(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLevel]);

  // Close the word card with Escape.
  useEffect(() => {
    if (!selectedWord && !dictWord) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedWord(null);
        closeDictionary();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedWord, dictWord]);

  // ---------- Handlers ----------
  const changeLevel = (level: Level) => {
    if (!article || level === activeLevel) return;
    setActiveLevel(level);
    levelRef.current = level;
    if (userRef.current) {
      api(`/api/me/history/${article.id}`, { method: "PATCH", json: { level } }).catch(() => {});
    } else {
      setGuestLevel(level);
      updateGuestHistory(article.slug, { lastLevel: level });
    }
    // Keep the reader near the same place after the text length changes.
    window.setTimeout(() => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: (maxScroll * positionRef.current) / 100, behavior: "auto" });
    }, 30);
  };

  const toggleHintMode = () => {
    const next = !hintMode;
    setHintModeState(next);
    setHintMode(next);
  };

  const toggleSaved = async () => {
    if (!article) return;
    const next = !saved;
    setSaved(next);
    try {
      if (userRef.current) {
        await api(`/api/me/history/${article.id}`, { method: "PATCH", json: { saved: next } });
      } else {
        updateGuestHistory(article.slug, { saved: next });
      }
      toast(next ? "Saved to your list." : "Removed from your saved articles.", "success");
    } catch (e) {
      setSaved(!next);
      toast((e as Error).message || "Could not update your saved articles.", "error");
    }
  };

  const saveWord = useCallback(
    async (word: VocabDTO, silent = false) => {
      const a = articleRef.current;
      if (!a) return;
      if (savedKeysRef.current.has(word.wordKey)) {
        if (!silent) toast("This word is already in your word list.", "info");
        return;
      }
      const nextKeys = new Set(savedKeysRef.current);
      nextKeys.add(word.wordKey);
      savedKeysRef.current = nextKeys;
      setSavedKeys(nextKeys);
      try {
        if (userRef.current) {
          await api("/api/me/words", { method: "POST", json: { wordId: word.id, sourceArticleId: a.id } });
        } else {
          saveGuestWord(word, { slug: a.slug, title: a.title, category: a.category });
        }
        if (!silent) toast(`“${word.word}” saved to your word list.`, "success");
        else toast(`“${word.word}” auto-saved to your word list.`, "success");
      } catch (e) {
        const rollback = new Set(savedKeysRef.current);
        rollback.delete(word.wordKey);
        savedKeysRef.current = rollback;
        setSavedKeys(rollback);
        toast((e as Error).message || "Could not save the word.", "error");
      }
    },
    [toast],
  );

  const openWord = (word: VocabDTO) => {
    setDictWord(null);
    setDictEntry(null);
    setSelectedWord(word);
    if (userRef.current?.autoSaveWords && !savedKeysRef.current.has(word.wordKey)) {
      void saveWord(word, true);
    }
  };

  const closeDictionary = () => {
    setDictWord(null);
    setDictEntry(null);
    setDictError(null);
    setDictLoading(false);
  };

  const openDictionary = async (rawWord: string) => {
    const word = rawWord.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "");
    if (!word) return;
    setSelectedWord(null);
    setDictWord(word);
    setDictLoading(true);
    setDictEntry(null);
    setDictError(null);

    const cacheKey = word.toLowerCase();
    const cached = readDictCache()[cacheKey];
    if (cached && Date.now() - cached.cachedAt < DICT_CACHE_TTL) {
      if (cached.value) {
        setDictEntry(cached.value);
      } else {
        setDictError("No definition found for this word.");
      }
      setDictLoading(false);
      return;
    }

    try {
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cacheKey)}`);
      if (res.status === 404) {
        setDictError("No definition found for this word.");
        writeDictCache(cacheKey, null);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as Array<{
        word: string;
        phonetic?: string;
        phonetics?: { text?: string }[];
        meanings?: { partOfSpeech?: string; definitions?: { definition?: string; example?: string }[] }[];
      }>;
      const entry = data?.[0];
      const meaning = entry?.meanings?.[0];
      const def = meaning?.definitions?.[0];
      const value: DictCacheValue = {
        word: entry?.word ?? word,
        phonetic: entry?.phonetic || entry?.phonetics?.find((p) => p.text)?.text,
        definition: def?.definition ?? "No definition found for this word.",
        example: def?.example,
      };
      setDictEntry(value);
      writeDictCache(cacheKey, value);
    } catch (err) {
      if (err instanceof TypeError) {
        setDictError("Could not reach the dictionary. Check your connection and try again.");
      } else {
        setDictError("Something went wrong while loading the meaning. Please try again.");
      }
    } finally {
      setDictLoading(false);
    }
  };

  const markFinished = async () => {
    if (!article) return;
    setCompleted(true);
    progressRef.current = 1;
    try {
      if (userRef.current) {
        await api(`/api/me/history/${article.id}`, { method: "PATCH", json: { completed: true, progress: 1 } });
      } else {
        updateGuestHistory(article.slug, { completed: true, progress: 1 });
      }
      toast("Story finished. Nicely done.", "success");
    } catch (e) {
      toast((e as Error).message || "Could not mark the story as finished.", "error");
    }
  };

  // ---------- Audio: article narration ----------
  const speakParagraph = useCallback(
    (index: number, session: number) => {
      if (!("speechSynthesis" in window)) return;
      const a = articleRef.current;
      if (!a) return;
      const version = a.versions.find((v) => v.level === levelRef.current) ?? a.versions[0];
      const parts = [a.title, ...version.body.split(/\n+/).map((p) => p.trim()).filter(Boolean)];
      if (session !== ttsRef.current.session || !ttsRef.current.active) return;
      if (index >= parts.length) {
        ttsRef.current.active = false;
        ttsRef.current.index = 0;
        ttsRef.current.baseIndex = 0;
        setTtsState("idle");
        return;
      }
      ttsRef.current.index = index;
      const u = new SpeechSynthesisUtterance(parts[index]);
      u.lang = "en-US";
      u.rate = ttsRef.current.rate;
      const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
      const preferredVoice =
        voices.find((v) => /Google US English|Samantha|Microsoft Aria|Microsoft Jenny|Daniel|Google UK English Female/i.test(v.name)) ?? voices[0];
      if (preferredVoice) u.voice = preferredVoice;
      u.onend = () => {
        if (session !== ttsRef.current.session) return;
        // Subtle highlight: follow the paragraph that is being read.
        const el = document.getElementById(`para-${index - 1}`);
        if (el) el.classList.remove("tts-active");
        speakParagraph(index + 1, session);
      };
      u.onerror = (event) => {
        if (session !== ttsRef.current.session) return;
        if (event.error === "interrupted" || event.error === "canceled") return;
        ttsRef.current.active = false;
        setTtsState("idle");
        toast("Audio stopped. Your browser may not support this voice.", "info");
      };
      const current = document.getElementById(`para-${index - 1}`);
      if (current) current.classList.add("tts-active");
      window.speechSynthesis.speak(u);
    },
    [toast],
  );

  const startTts = () => {
    if (!("speechSynthesis" in window)) {
      toast("This browser does not support read-aloud audio.", "info");
      return;
    }
    window.speechSynthesis.cancel();
    ttsRef.current.session += 1;
    ttsRef.current.active = true;
    ttsRef.current.rate = speed;
    ttsRef.current.index = 0;
    ttsRef.current.baseIndex = 0;
    setTtsState("playing");
    speakParagraph(0, ttsRef.current.session);
  };

  const toggleTts = () => {
    if (!("speechSynthesis" in window)) {
      toast("This browser does not support read-aloud audio.", "info");
      return;
    }
    if (ttsState === "playing") {
      window.speechSynthesis.pause();
      setTtsState("paused");
    } else if (ttsState === "paused") {
      window.speechSynthesis.resume();
      setTtsState("playing");
    } else {
      startTts();
    }
  };

  const changeSpeed = (next: number) => {
    setSpeed(next);
    ttsRef.current.rate = next;
    if (ttsState !== "idle" && ttsRef.current.active) {
      // Restart the current paragraph at the new speed.
      const resumeAt = Math.max(0, ttsRef.current.index);
      ttsRef.current.session += 1;
      window.speechSynthesis.cancel();
      ttsRef.current.active = true;
      setTtsState("playing");
      speakParagraph(resumeAt, ttsRef.current.session);
    }
  };

  const speakWord = (word: string) => {
    if (!("speechSynthesis" in window)) {
      toast("This browser does not support pronunciation audio.", "info");
      return;
    }
    if (ttsRef.current.active) {
      ttsRef.current.active = false;
      ttsRef.current.session += 1;
      window.speechSynthesis.cancel();
      setTtsState("idle");
    }
    const u = new SpeechSynthesisUtterance(word);
    u.lang = "en-US";
    u.rate = 0.82;
    const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
    const voice = voices.find((v) => /Google US English|Samantha|Microsoft Aria|Microsoft Jenny/i.test(v.name)) ?? voices[0];
    if (voice) u.voice = voice;
    window.speechSynthesis.speak(u);
  };

  // ---------- Render helpers ----------
  const renderParagraph = (paragraph: string, pIndex: number) => {
    const parts = paragraph.split(/(\s+)/);
    return parts.map((part, i) => {
      if (!part) return null;
      if (/^\s+$/.test(part)) return part;
      const match = part.match(/^([^A-Za-z]*)([A-Za-z][A-Za-z'’-]*)(.*)$/);
      if (!match) return part;
      const [, lead, core, trail] = match;
      let found: VocabDTO | undefined;
      for (const key of candidateKeys(core)) {
        found = vocabLookup.get(key);
        if (found) break;
      }
      if (!found) {
        return (
          <span key={`${pIndex}-${i}`}>
            {lead}
            <button
              type="button"
              className="word-token"
              onClick={(e) => {
                e.stopPropagation();
                void openDictionary(core);
              }}
              aria-label={`${core}. Open dictionary for ${core}`}
            >
              {core}
            </button>
            {trail}
          </span>
        );
      }
      const isOpen = selectedWord?.wordKey === found.wordKey;
      const isSaved = savedKeys.has(found.wordKey);
      return (
        <span key={`${pIndex}-${i}`}>
          {lead}
          <button
            type="button"
            className={`vocab-word ${hintMode ? "hinted" : ""} ${isOpen ? "open" : ""} ${isSaved ? "saved" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              openWord(found!);
            }}
            aria-label={`${core}. Open word card for ${found.word}`}
          >
            {core}
          </button>
          {trail}
        </span>
      );
    });
  };

  if (loading) {
    return (
      <div className="container article-loading">
        <div className="skeleton" style={{ height: 18, width: 180 }} />
        <div className="skeleton" style={{ height: 54, width: "82%", marginTop: 22 }} />
        <div className="skeleton" style={{ height: 54, width: "58%", marginTop: 10 }} />
        <div className="skeleton" style={{ height: 320, width: "100%", marginTop: 28, borderRadius: 24 }} />
        <div className="skeleton" style={{ height: 20, width: "100%", marginTop: 30 }} />
        <div className="skeleton" style={{ height: 20, width: "92%", marginTop: 12 }} />
        <div className="skeleton" style={{ height: 20, width: "86%", marginTop: 12 }} />
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="container article-error">
        <div className="empty-panel">
          <Lightbulb size={28} />
          <h3>We could not open this story</h3>
          <p>{error ?? "The article may have moved."}</p>
          <Link href="/" className="btn btn-primary" style={{ marginTop: 8 }}>
            <ArrowLeft size={17} /> Back to Discover
          </Link>
        </div>
      </div>
    );
  }

  const cat = getCategory(article.category);
  const flavor = kindLabel(article.kind);
  const currentMinutes = activeVersion?.readingMinutes ?? article.readingMinutes;
  const currentWords = activeVersion?.wordCount ?? 0;
  const answeredCount = Object.keys(quizAnswers).length;
  const quizScore = article.quiz.reduce((sum, q) => (quizAnswers[q.id] === q.answerIndex ? sum + 1 : sum), 0);
  const selectedDef = selectedWord ? definitionForReader(selectedWord.definitions, activeLevel) : "";
  const savedWordNow = selectedWord ? savedKeys.has(selectedWord.wordKey) : false;

  return (
    <div className="article-page" style={{ "--cat": cat?.color ?? "#1B2A4A" } as React.CSSProperties}>
      <div className="reading-progress" aria-hidden="true">
        <span style={{ width: `${scrollPct}%` }} />
      </div>

      <div className="container article-container">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Discover</Link>
          <ChevronRight size={14} />
          <Link href={`/category/${article.category}`}>{cat?.name}</Link>
          <ChevronRight size={14} />
          <span aria-current="page">Story</span>
        </nav>

        <header className="article-head">
          <div className="article-kicker">
            <span className="badge badge-cat" style={{ background: cat?.color }}>
              {cat?.name}
            </span>
            {flavor && <span className={`badge badge-solid badge-${article.kind}`}>{flavor}</span>}
            <span className="article-date">{formatDate(article.publishedAt, { day: "numeric", month: "long", year: "numeric" })}</span>
          </div>
          <h1>{article.title}</h1>
          <p className="article-summary">{article.summary}</p>
          <div className="article-meta">
            <span>
              <Clock size={15} /> {formatMinutes(currentMinutes)}
            </span>
            <span className="dot" />
            <span>{currentWords} words at {activeLevel}</span>
            <span className="dot" />
            <span>CurioRead Editors</span>
            {saved && (
              <>
                <span className="dot" />
                <span className="saved-flag">
                  <Bookmark size={13} fill="currentColor" /> Saved
                </span>
              </>
            )}
          </div>
        </header>

        <div className="article-cover-wrap">
          <img src={coverUrl(article.slug)} alt={`${cat?.name} cover illustration for ${article.title}`} className="article-cover" />
        </div>

        <div className="article-toolbar" role="region" aria-label="Reading controls">
          <div className="level-tabs" role="tablist" aria-label="Choose a reading level">
            {LEVELS.map((level) => {
              const available = article.versions.some((v) => v.level === level);
              return (
                <button
                  key={level}
                  type="button"
                  role="tab"
                  aria-selected={activeLevel === level}
                  disabled={!available}
                  className={`level-tab ${activeLevel === level ? "active" : ""}`}
                  onClick={() => changeLevel(level)}
                  title={`${LEVEL_INFO[level].name}: ${LEVEL_INFO[level].blurb}`}
                >
                  <b>{level}</b>
                  <span>{LEVEL_INFO[level].name}</span>
                </button>
              );
            })}
          </div>
          <div className="toolbar-actions">
            <button
              type="button"
              className={`tool-btn ${hintMode ? "on" : ""}`}
              onClick={toggleHintMode}
              aria-pressed={hintMode}
              title={hintMode ? "Hard words are underlined. Tap to turn hints off." : "Turn hints on to underline hard words."}
            >
              {hintMode ? <Eye size={16} /> : <EyeOff size={16} />}
              <span>Hints {hintMode ? "on" : "off"}</span>
            </button>
            <button
              type="button"
              className={`tool-btn ${saved ? "saved" : ""}`}
              onClick={toggleSaved}
              aria-pressed={saved}
              title={saved ? "Remove from saved articles" : "Save this article for later"}
            >
              {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              <span>{saved ? "Saved" : "Save"}</span>
            </button>
          </div>
        </div>

        <div className="article-layout">
          <article className="article-body-wrap">
            <div className="level-note">
              <span className="level-badge">{activeLevel}</span>
              <span>
                <strong>{LEVEL_INFO[activeLevel].name}.</strong> {LEVEL_INFO[activeLevel].blurb} Every level tells the same story.
              </span>
            </div>

            <div className="listen-bar">
              <button type="button" className="listen-btn" onClick={toggleTts} aria-label={ttsState === "playing" ? "Pause article audio" : "Listen to this article"}>
                {ttsState === "playing" ? <Pause size={18} /> : <Headphones size={18} />}
                <span>{ttsState === "playing" ? "Pause" : ttsState === "paused" ? "Resume" : "Listen to this article"}</span>
              </button>
              {ttsState !== "idle" && (
                <button type="button" className="listen-stop" onClick={stopTts} aria-label="Stop audio" title="Stop">
                  <Square size={15} />
                </button>
              )}
              <div className="speed-group" role="group" aria-label="Audio speed">
                <span>Speed</span>
                {SPEEDS.map((s) => (
                  <button key={s} type="button" className={speed === s ? "active" : ""} onClick={() => changeSpeed(s)} aria-pressed={speed === s}>
                    {s}×
                  </button>
                ))}
              </div>
              {!audioSupported && <span className="listen-warning">Read-aloud is not supported in this browser.</span>}
            </div>

            {resumed && (
              <div className="resume-note">
                <BookmarkCheck size={16} /> Welcome back. We moved you to the place where you stopped.
              </div>
            )}

            {hintMode && article.vocab.length > 0 && (
              <p className="hint-help">
                <span className="hint-sample">underlined word</span> Tap a subtly underlined word for a simple explanation, an example, and its sound.
              </p>
            )}

            <div className="article-text" lang="en">
              {paragraphs.map((p, i) => (
                <p key={i} id={`para-${i}`} className="article-para">
                  {renderParagraph(p, i)}
                </p>
              ))}
            </div>

            <div className="finish-card">
              <div>
                <span className="section-eyebrow">The end</span>
                <h3>{completed ? "You finished this story." : "How was that?"}</h3>
                <p>
                  {completed
                    ? "It is saved in your reading history. Try the quick quiz below, or pick another story."
                    : "Mark it as finished to close the loop, or keep scrolling to check what you understood."}
                </p>
              </div>
              {completed ? (
                <span className="finished-badge">
                  <CheckCircle2 size={18} /> Finished
                </span>
              ) : (
                <button type="button" className="btn btn-primary" onClick={markFinished}>
                  <Check size={17} /> Mark as finished
                </button>
              )}
            </div>

            {article.sourceUrls.length > 0 && (
              <section className="sources-box" aria-label="Sources">
                <h3>Sources</h3>
                <p>This current story was written from the reporting below. The text is original.</p>
                <ul>
                  {article.sourceUrls.map((url, i) => {
                    let label = url;
                    try {
                      label = new URL(url).hostname.replace(/^www\./, "");
                    } catch {
                      // keep the raw URL
                    }
                    return (
                      <li key={url}>
                        <a href={url} target="_blank" rel="noopener noreferrer">
                          {label} <ArrowRight size={13} />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </article>

          <aside className="article-aside" aria-label="Reading tips">
            <div className="aside-card">
              <span className="aside-icon">
                <Lightbulb size={19} />
              </span>
              <h3>Read at your pace</h3>
              <p>
                You are reading at <strong>{activeLevel}</strong>. Switch tabs any time; the facts stay the same and your place is kept.
              </p>
            </div>
            <div className="aside-card aside-words">
              <span className="aside-icon">
                <Ear size={19} />
              </span>
              <h3>Words in this story</h3>
              <p>{article.vocab.length} words have a card. Tap one to hear it, understand it, and save it.</p>
              <ul className="aside-word-list">
                {article.vocab.slice(0, 6).map((v) => (
                  <li key={v.id}>
                    <button type="button" onClick={() => openWord(v)}>
                      {v.word}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="aside-card aside-progress">
              <div className="aside-progress-head">
                <h3>Your progress</h3>
                <span>{Math.max(scrollPct, Math.round(progressRef.current * 100))}%</span>
              </div>
              <div className="progress-track">
                <span style={{ width: `${Math.max(scrollPct, Math.round(progressRef.current * 100))}%` }} />
              </div>
              <p>{user ? "Saved to your account automatically." : "Saved on this device. Create an account to keep it forever."}</p>
            </div>
          </aside>
        </div>

        {article.quiz.length > 0 && (
          <section className="quiz-section" aria-labelledby="quiz-title">
            <div className="section-head">
              <div>
                <span className="section-eyebrow">Check yourself</span>
                <h2 className="section-title" id="quiz-title">
                  Did the story stay with you?
                </h2>
                <p className="section-sub">{article.quiz.length} quick questions. No pressure, no timer.</p>
              </div>
            </div>
            <div className="quiz-list">
              {article.quiz.map((q, qi) => {
                const chosen = quizAnswers[q.id];
                return (
                  <div key={q.id} className={`quiz-card ${quizChecked ? (chosen === q.answerIndex ? "is-correct" : "is-wrong") : ""}`}>
                    <div className="quiz-question">
                      <span className="quiz-num">{qi + 1}</span>
                      <h3>{q.question}</h3>
                    </div>
                    <div className="quiz-options" role="group" aria-label={`Question ${qi + 1} options`}>
                      {q.options.map((opt, oi) => {
                        const isChosen = chosen === oi;
                        const isAnswer = q.answerIndex === oi;
                        let cls = "";
                        if (quizChecked && isAnswer) cls = "correct";
                        else if (quizChecked && isChosen && !isAnswer) cls = "wrong";
                        else if (isChosen) cls = "chosen";
                        return (
                          <button
                            key={oi}
                            type="button"
                            className={`quiz-option ${cls}`}
                            disabled={quizChecked}
                            onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                            aria-pressed={isChosen}
                          >
                            <span className="quiz-letter">{String.fromCharCode(65 + oi)}</span>
                            <span>{opt}</span>
                            {quizChecked && isAnswer && <Check size={17} className="quiz-mark" />}
                            {quizChecked && isChosen && !isAnswer && <X size={17} className="quiz-mark" />}
                          </button>
                        );
                      })}
                    </div>
                    {quizChecked && (
                      <div className="quiz-explain">
                        <strong>{chosen === q.answerIndex ? "Correct." : "Not quite."}</strong> {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="quiz-actions">
              {!quizChecked ? (
                <>
                  <button
                    type="button"
                    className="btn btn-navy btn-lg"
                    disabled={answeredCount < article.quiz.length}
                    onClick={() => setQuizChecked(true)}
                  >
                    Check my answers
                  </button>
                  {answeredCount < article.quiz.length && (
                    <span className="quiz-hint">
                      Answer all {article.quiz.length} questions to check ({answeredCount}/{article.quiz.length} done).
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="quiz-score">
                    You got <strong>{quizScore}</strong> of {article.quiz.length} right.
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setQuizAnswers({});
                      setQuizChecked(false);
                    }}
                  >
                    <RotateCcw size={16} /> Try again
                  </button>
                </>
              )}
            </div>
          </section>
        )}

        {related.length > 0 && (
          <section className="related-section" aria-labelledby="related-title">
            <div className="section-head">
              <div>
                <span className="section-eyebrow">Keep wandering</span>
                <h2 className="section-title" id="related-title">
                  More in {cat?.name}
                </h2>
              </div>
              <Link href={`/category/${article.category}`} className="link-arrow">
                All {cat?.name} stories <ArrowRight size={15} />
              </Link>
            </div>
            <div className="cards-grid">
              {related.map((r) => (
                <ArticleCard key={r.id} article={r} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Word card: a small floating card on desktop, a sheet on phones */}
      {selectedWord && (
        <>
          <button type="button" className="word-backdrop" aria-label="Close word card" onClick={() => setSelectedWord(null)} tabIndex={-1} />
          <aside className="word-card" role="dialog" aria-modal="false" aria-label={`Word card for ${selectedWord.word}`}>
            <div className="word-card-top">
              <div className="word-title-wrap">
                <span className="word-card-label">Word card</span>
                <h3 id="word-card-title">{selectedWord.word}</h3>
              </div>
              <div className="word-card-btns">
                <button type="button" className="word-audio-btn" onClick={() => speakWord(selectedWord.word)} aria-label={`Hear the pronunciation of ${selectedWord.word}`}>
                  <Volume2 size={18} />
                  <span>Hear it</span>
                </button>
                <button type="button" className="icon-btn" onClick={() => setSelectedWord(null)} aria-label="Close word card">
                  <X size={19} />
                </button>
              </div>
            </div>
            <p className="word-def">{selectedDef}</p>
            <div className="word-example">
              <span>Example</span>
              <p>“{selectedWord.example}”</p>
            </div>
            <div className="word-card-foot">
              <span className="word-foot-note">Tap “Hear it” to practise the sound.</span>
              <button
                type="button"
                className={`btn btn-sm ${savedWordNow ? "btn-saved" : "btn-primary"}`}
                onClick={() => saveWord(selectedWord)}
                disabled={savedWordNow}
              >
                {savedWordNow ? (
                  <>
                    <Check size={16} /> Saved
                  </>
                ) : (
                  <>
                    <Bookmark size={16} /> Save word
                  </>
                )}
              </button>
            </div>
          </aside>
        </>
      )}

      {/* Dictionary card for any tapped word that is not in the article's vocabulary list */}
      {dictWord && (
        <>
          <button type="button" className="word-backdrop" aria-label="Close word card" onClick={closeDictionary} tabIndex={-1} />
          <aside className="word-card" role="dialog" aria-modal="false" aria-label={`Word card for ${dictWord}`}>
            <div className="word-card-top">
              <div className="word-title-wrap">
                <span className="word-card-label">Dictionary</span>
                <h3 id="word-card-title">{dictEntry?.word ?? dictWord}</h3>
                {dictEntry?.phonetic && <span className="word-phonetic">{dictEntry.phonetic}</span>}
              </div>
              <div className="word-card-btns">
                <button type="button" className="word-audio-btn" onClick={() => speakWord(dictWord)} aria-label={`Hear the pronunciation of ${dictWord}`}>
                  <Volume2 size={18} />
                  <span>Hear it</span>
                </button>
                <button type="button" className="icon-btn" onClick={closeDictionary} aria-label="Close word card">
                  <X size={19} />
                </button>
              </div>
            </div>
            {dictLoading ? (
              <p className="word-def">Looking up the meaning…</p>
            ) : dictError ? (
              <p className="word-def word-error">{dictError}</p>
            ) : (
              <p className="word-def">{dictEntry?.definition}</p>
            )}
            {dictEntry?.example && (
              <div className="word-example">
                <span>Example</span>
                <p>“{dictEntry.example}”</p>
              </div>
            )}
            <div className="word-card-foot">
              {dictError ? (
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => void openDictionary(dictWord!)}>
                  Try again
                </button>
              ) : (
                <span className="word-foot-note">Meaning from a free English dictionary.</span>
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
