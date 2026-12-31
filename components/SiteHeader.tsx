"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  ChevronDown,
  Flame,
  LayoutGrid,
  Library,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  UserPlus,
  X,
} from "lucide-react";
import Logo from "./Logo";
import Avatar from "./Avatar";
import { useApp } from "./Providers";
import { api } from "@/lib/client";

const NAV = [
  { href: "/", label: "Discover", icon: LayoutGrid },
  { href: "/library", label: "My Reading", icon: Library },
  { href: "/words", label: "Word List", icon: Bookmark },
  { href: "/flashcards", label: "Flashcards", icon: Flame },
];

export default function SiteHeader() {
  const { user, authLoading, resolvedTheme, changeTheme, logout } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [verifyLink, setVerifyLink] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenu(false);
  }, [pathname]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  async function resendVerification() {
    setSending(true);
    try {
      const res = await api<{ devVerifyUrl?: string | null }>("/api/auth/resend-verification", { method: "POST" });
      setVerifyLink(res.devVerifyUrl ?? null);
    } catch (error) {
      // The toast layer is owned by the provider; keep this small and local.
      setVerifyLink(null);
      window.alert((error as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Logo />

        <nav className="desktop-nav" aria-label="Main navigation">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className={`nav-link ${isActive(item.href) ? "active" : ""}`}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => changeTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label={resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={resolvedTheme === "dark" ? "Light theme" : "Dark theme"}
          >
            {resolvedTheme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
          </button>

          {authLoading ? (
            <span className="header-skeleton" aria-hidden="true" />
          ) : user ? (
            <div className="user-menu">
              <button
                type="button"
                className="user-menu-btn"
                onClick={() => setUserMenu((v) => !v)}
                aria-expanded={userMenu}
                aria-haspopup="menu"
              >
                <Avatar avatar={user.avatar} size={34} />
                <span className="user-menu-name">{user.name || "Reader"}</span>
                <ChevronDown size={15} />
              </button>
              {userMenu && (
                <div className="user-dropdown" role="menu">
                  <div className="user-dropdown-head">
                    <strong>{user.name || "Reader"}</strong>
                    <span>{user.email}</span>
                    <span className="level-pill">Reading at {user.readingLevel}</span>
                  </div>
                  <Link href="/settings" role="menuitem" className="dropdown-item">
                    <Settings size={16} /> Profile &amp; settings
                  </Link>
                  <Link href="/library" role="menuitem" className="dropdown-item">
                    <Library size={16} /> Reading history
                  </Link>
                  <Link href="/words" role="menuitem" className="dropdown-item">
                    <Bookmark size={16} /> Word list
                  </Link>
                  <button type="button" role="menuitem" className="dropdown-item danger" onClick={handleLogout}>
                    <LogOut size={16} /> Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="auth-links">
              <Link href="/login" className="btn btn-ghost btn-sm">
                Log in
              </Link>
              <Link href="/signup" className="btn btn-primary btn-sm">
                Join free
              </Link>
            </div>
          )}

          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {user && !user.emailVerified && (
        <div className="verify-bar">
          <span>
            Please verify your email address. We sent a link to <strong>{user.email}</strong>.
          </span>
          {verifyLink ? (
            <a href={verifyLink} className="verify-link" target="_blank" rel="noreferrer">
              Open verification link (dev)
            </a>
          ) : (
            <button type="button" className="verify-link" onClick={resendVerification} disabled={sending}>
              {sending ? "Sending…" : "Resend email"}
            </button>
          )}
        </div>
      )}

      {mobileOpen && (
        <div className="mobile-nav">
          <nav aria-label="Mobile navigation">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} className={`mobile-nav-link ${isActive(item.href) ? "active" : ""}`}>
                  <Icon size={19} /> {item.label}
                </Link>
              );
            })}
            <Link href="/settings" className="mobile-nav-link">
              <Settings size={19} /> Settings
            </Link>
          </nav>
          {!user && !authLoading && (
            <div className="mobile-auth">
              <Link href="/login" className="btn btn-secondary btn-block">
                Log in
              </Link>
              <Link href="/signup" className="btn btn-primary btn-block">
                <UserPlus size={17} /> Create a free account
              </Link>
            </div>
          )}
          {user && (
            <button type="button" className="btn btn-secondary btn-block" onClick={handleLogout}>
              <LogOut size={17} /> Log out
            </button>
          )}
        </div>
      )}
    </header>
  );
}
