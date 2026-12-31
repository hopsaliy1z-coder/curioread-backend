"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Headphones, Layers, Sparkles } from "lucide-react";
import Logo from "./Logo";
import { coverUrl } from "./ArticleCard";
import { api } from "@/lib/client";
import { SLOGAN } from "@/lib/constants";
import type { ArticleSummaryDTO } from "@/lib/types";

export default function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const [covers, setCovers] = useState<ArticleSummaryDTO[]>([]);

  useEffect(() => {
    let active = true;
    api<{ articles: ArticleSummaryDTO[] }>("/api/articles?limit=3")
      .then((res) => {
        if (active) setCovers(res.articles);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="auth-page">
      <div className="container auth-grid">
        <section className="auth-form-side">
          <div className="auth-mobile-brand">
            <Logo />
          </div>
          <span className="section-eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p className="auth-sub">{subtitle}</p>
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </section>

        <aside className="auth-art" aria-hidden="true">
          <div className="auth-art-top">
            <span className="auth-art-brand"><span className="auth-art-mark">C</span> CurioRead</span>
            <span className="auth-art-slogan"><Sparkles size={14} /> {SLOGAN}</span>
          </div>
          <div className="auth-art-collage">
            {covers[0] && (
              <div className="auth-cover auth-cover-1">
                <img src={coverUrl(covers[0].slug)} alt="" />
              </div>
            )}
            {covers[1] && (
              <div className="auth-cover auth-cover-2">
                <img src={coverUrl(covers[1].slug)} alt="" />
              </div>
            )}
            {covers[2] && (
              <div className="auth-cover auth-cover-3">
                <img src={coverUrl(covers[2].slug)} alt="" />
              </div>
            )}
            <div className="auth-float auth-float-1"><Layers size={16} /> A1 → C2</div>
            <div className="auth-float auth-float-2"><Headphones size={16} /> Listen as you read</div>
            <div className="auth-float auth-float-3"><BookOpen size={16} /> Your place is kept</div>
          </div>
          <div className="auth-art-quote">
            <p>“A new language opens a new window on the world. A good story makes you want to look outside.”</p>
            <span>Two fresh stories every morning. Six levels each. One calm place to read.</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function GoogleButton({ label = "Continue with Google", disabled = false }: { label?: string; disabled?: boolean }) {
  return (
    <a href="/api/auth/google" className={`btn google-btn btn-block ${disabled ? "disabled" : ""}`} aria-disabled={disabled}>
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.6 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.4-.4-3.5z" />
      </svg>
      {label}
    </a>
  );
}

export function AuthDivider() {
  return <div className="auth-divider"><span>or use email</span></div>;
}

export function AuthSwitch({ text, href, linkText }: { text: string; href: string; linkText: string }) {
  return (
    <p className="auth-switch">
      {text} <Link href={href}>{linkText} <ArrowRight size={14} /></Link>
    </p>
  );
}
