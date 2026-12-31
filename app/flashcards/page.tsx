"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  Layers,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useApp } from "@/components/Providers";
import { api } from "@/lib/client";
import { getCategory, type Level } from "@/lib/constants";
import { definitionForReader } from "@/lib/levels";
import type { FlashcardDTO } from "@/lib/types";

interface DeckResponse {
  level: Level;
  cards: FlashcardDTO[];
  dueCount: number;
  reviewsToday: number;
  total: number;
}

export default function FlashcardsPage() {
  const { user, authLoading, dataVersion, toast, bumpData } = useApp();
  const [deck, setDeck] = useState<DeckResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [known, setKnown] = useState(0);
  const [again, setAgain] = useState(0);
  const [finished, setFinished] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sessionCards, setSessionCards] = useState<FlashcardDTO[]>([]);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api<DeckResponse>("/api/me/flashcards");
      setDeck(res);
      setSessionCards(res.cards);
      setIndex(0);
      setRevealed(false);
      setKnown(0);
      setAgain(0);
      setFinished(false);
    } catch (e) {
      toast((e as Error).message || "Could not load your flashcards.", "error");
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    if (authLoading) return;
    void load();
  }, [authLoading, load, dataVersion]);

  const current = sessionCards[index];

  const reveal = () => {
    if (!revealed) setRevealed(true);
  };

  const review = async (knew: boolean) => {
    if (!current || submitting) return;
    setSubmitting(true);
    try {
      const res = await api<{ nextLabel: string; dueCount: number }>("/api/me/flashcards/review", {
        method: "POST",
        json: { wordId: current.wordId, knew },
      });
      if (knew) setKnown((k) => k + 1);
      else setAgain((a) => a + 1);
      if (deck) setDeck({ ...deck, dueCount: res.dueCount, reviewsToday: deck.reviewsToday + 1 });
      toast(`“${current.word}” — next review: ${res.nextLabel.toLowerCase()}.`, knew ? "success" : "info");
      if (index + 1 >= sessionCards.length) {
        setFinished(true);
      } else {
        setIndex((i) => i + 1);
        setRevealed(false);
      }
    } catch (e) {
      toast((e as Error).message || "Could not save your answer.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const speak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast("This browser does not support pronunciation audio.", "info");
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.82;
    const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
    const voice = voices.find((v) => /Google US English|Samantha|Microsoft Aria|Microsoft Jenny/i.test(v.name)) ?? voices[0];
    if (voice) u.voice = voice;
    window.speechSynthesis.speak(u);
  };

  // ---------- Guest ----------
  if (!authLoading && !user) {
    return (
      <div className="container page-shell flashcards-page">
        <header className="page-head">
          <div>
            <span className="section-eyebrow">Daily memory practice</span>
            <h1>Flashcards</h1>
            <p>Five to ten words a day, reviewed at the moment you are about to forget them.</p>
          </div>
        </header>
        <div className="flash-guest">
          <div className="flash-guest-art" aria-hidden="true">
            <span className="flash-ghost-card g1">curiosity</span>
            <span className="flash-ghost-card g2">wander</span>
            <span className="flash-ghost-card g3">delight</span>
          </div>
          <div className="flash-guest-copy">
            <span className="section-eyebrow">A calm way to remember</span>
            <h2>Turn saved words into words you own.</h2>
            <p>
              Flashcards need a free account so your review schedule can follow you. Save words while you read, and each day
              CurioRead picks a small deck: five to ten words, no more.
            </p>
            <ul className="flash-benefits">
              <li><Check size={16} /> <span><strong>“I know”</strong> moves a word further into the future: 1 day, 3 days, then 7, 14, 30 and 60.</span></li>
              <li><Check size={16} /> <span><strong>“I don’t know”</strong> brings it back in 10 minutes while it is still fresh.</span></li>
              <li><Check size={16} /> <span>Every meaning is written one step simpler than your reading level.</span></li>
            </ul>
            <div className="flash-guest-actions">
              <Link href="/signup" className="btn btn-primary btn-lg">
                Create a free account <ArrowRight size={17} />
              </Link>
              <Link href="/login" className="btn btn-secondary btn-lg">
                I already have one
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (authLoading || loading) {
    return (
      <div className="container page-shell flashcards-page">
        <header className="page-head">
          <div>
            <span className="section-eyebrow">Daily memory practice</span>
            <h1>Flashcards</h1>
          </div>
        </header>
        <div className="skeleton" style={{ height: 420, maxWidth: 660, margin: "20px auto 0", borderRadius: 26 }} />
      </div>
    );
  }

  const hasCards = sessionCards.length > 0;

  return (
    <div className="container page-shell flashcards-page">
      <header className="page-head">
        <div>
          <span className="section-eyebrow">Daily memory practice</span>
          <h1>Flashcards</h1>
          <p>Five to ten words a day. Say the meaning before you turn the card, then tell the truth: do you know it?</p>
        </div>
        <div className="flash-stat-chips">
          <span><Layers size={15} /> <strong>{deck?.total ?? 0}</strong> words saved</span>
          <span><RotateCcw size={15} /> <strong>{deck?.dueCount ?? 0}</strong> due now</span>
          <span><Sparkles size={15} /> <strong>{deck?.reviewsToday ?? 0}</strong> reviewed today</span>
        </div>
      </header>

      {(!deck || deck.total === 0) ? (
        <div className="empty-panel flash-empty">
          <BookOpen size={28} />
          <h3>No words to review yet</h3>
          <p>Save a few words while you read. They will appear here as a small daily deck, ready for review.</p>
          <div className="empty-actions">
            <Link href="/#today" className="btn btn-primary">Read a story</Link>
            <Link href="/words" className="btn btn-secondary">Open word list</Link>
          </div>
        </div>
      ) : finished ? (
        <div className="flash-summary">
          <div className="summary-burst"><Brain size={32} /></div>
          <span className="section-eyebrow">Session complete</span>
          <h2>Your brain says thank you.</h2>
          <p>
            You reviewed {known + again} {known + again === 1 ? "word" : "words"}. Words you knew will return later; any you
            were unsure about will come back in 10 minutes.
          </p>
          <div className="summary-stats">
            <div className="summary-known"><Check size={18} /><strong>{known}</strong><span>I know</span></div>
            <div className="summary-again"><RotateCcw size={18} /><strong>{again}</strong><span>Again soon</span></div>
          </div>
          <div className="summary-actions">
            <button type="button" className="btn btn-primary" onClick={() => void load()}>
              <RotateCcw size={16} /> Check for more due words
            </button>
            <Link href="/words" className="btn btn-secondary">Back to word list</Link>
            <Link href="/#today" className="btn btn-ghost">Read something new <ArrowRight size={15} /></Link>
          </div>
        </div>
      ) : !hasCards ? (
        <div className="empty-panel flash-empty">
          <Sparkles size={28} />
          <h3>All caught up for now</h3>
          <p>
            You have no words due at this moment. Words you marked “I know” return tomorrow or later. Come back then, or
            check again in a few minutes after an “I don&apos;t know”.
          </p>
          <div className="empty-actions">
            <Link href="/#today" className="btn btn-primary">Read a new story</Link>
            <Link href="/words" className="btn btn-secondary">Back to word list</Link>
          </div>
        </div>
      ) : (
        current && (
          <div className="flash-stage">
            <div className="flash-progress-row">
              <span>Card {index + 1} of {sessionCards.length}</span>
              <div className="flash-dots" aria-hidden="true">
                {sessionCards.map((_, i) => (
                  <span key={i} className={i < index ? "done" : i === index ? "current" : ""} />
                ))}
              </div>
              <span>{deck?.dueCount ?? 0} due</span>
            </div>

            <div
              className={`flashcard ${revealed ? "revealed" : ""}`}
              role="button"
              tabIndex={0}
              aria-label={revealed ? "Flashcard meaning shown. Press Enter to hide." : `Flashcard: ${current.word}. Press Enter or click to reveal the meaning.`}
              onClick={() => setRevealed((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setRevealed((v) => !v);
                }
              }}
            >
              <div className="flashcard-top">
                <span className={`flash-status status-${current.status}`}>
                  {current.status === "new" ? "New word" : current.status === "learning" ? "Learning" : "Known"}
                </span>
                <button
                  type="button"
                  className="word-audio-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    speak(current.word);
                  }}
                  aria-label={`Hear the pronunciation of ${current.word}`}
                >
                  <Volume2 size={16} /> Hear it
                </button>
              </div>

              <div className="flashcard-main">
                <h2 className="flash-word">{current.word}</h2>
                {revealed ? (
                  <div className="flash-answer">
                    <p className="flash-definition">{definitionForReader(current.definitions, deck?.level ?? "B1")}</p>
                    <div className="flash-example">
                      <span>Example</span>
                      <p>“{current.example}”</p>
                    </div>
                  </div>
                ) : (
                  <div className="flash-hidden">
                    <span className="flash-tap-icon"><RotateCcw size={19} /></span>
                    <p>Say the meaning in your head. Then tap the card to turn it over.</p>
                  </div>
                )}
              </div>

              <div className="flashcard-bottom">
                {revealed ? "Tap to hide the meaning again" : "Tap anywhere on the card to reveal"}
              </div>
            </div>

            <div className="flash-controls">
              {!revealed ? (
                <button type="button" className="btn btn-navy btn-lg flash-show-btn" onClick={reveal}>
                  Show meaning
                </button>
              ) : (
                <>
                  <button type="button" className="btn flash-again-btn btn-lg" onClick={() => review(false)} disabled={submitting}>
                    <RotateCcw size={18} /> I don&apos;t know
                    <small>Back in 10 minutes</small>
                  </button>
                  <button type="button" className="btn flash-know-btn btn-lg" onClick={() => review(true)} disabled={submitting}>
                    <Check size={19} /> I know
                    <small>Review later</small>
                  </button>
                </>
              )}
            </div>
            <p className="flash-footnote">
              <Brain size={14} /> Spaced repetition works best when you answer honestly. Guessing “I know” only brings the word back sooner.
            </p>
          </div>
        )
      )}
    </div>
  );
}
