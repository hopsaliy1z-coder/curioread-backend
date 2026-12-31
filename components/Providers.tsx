"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { api } from "@/lib/client";
import {
  clearGuestData,
  guestDailySeconds,
  guestHistoryForMerge,
  guestWordsForMerge,
  hasGuestProgress,
} from "@/lib/guest";
import type { UserDTO } from "@/lib/types";

type ThemePref = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";
type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface AppContextValue {
  user: UserDTO | null;
  authLoading: boolean;
  dataVersion: number;
  themePref: ThemePref;
  resolvedTheme: ResolvedTheme;
  toast: (message: string, kind?: ToastKind) => void;
  signIn: (user: UserDTO) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUser: (user: UserDTO) => void;
  changeTheme: (pref: ThemePref) => Promise<void>;
  bumpData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const THEME_KEY = "curioread_theme";

function isThemePref(value: unknown): value is ThemePref {
  return value === "light" || value === "dark" || value === "system";
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside Providers");
  return ctx;
}

export default function Providers({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataVersion, setDataVersion] = useState(0);
  const [themePref, setThemePref] = useState<ThemePref>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(0);

  const applyTheme = useCallback((pref: ThemePref) => {
    if (typeof window === "undefined") return;
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const dark = pref === "dark" || (pref === "system" && prefersDark);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    setResolvedTheme(dark ? "dark" : "light");
  }, []);

  const toast = useCallback((message: string, kind: ToastKind = "info") => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Load the session and initial theme.
  useEffect(() => {
    let active = true;
    let savedPref: ThemePref = "system";
    try {
      const stored = window.localStorage.getItem(THEME_KEY);
      if (isThemePref(stored)) savedPref = stored;
    } catch {
      // ignore storage errors
    }
    setThemePref(savedPref);
    applyTheme(savedPref);
    api<{ user: UserDTO | null }>("/api/auth/session")
      .then(({ user: sessionUser }) => {
        if (!active) return;
        setUser(sessionUser);
        if (sessionUser) {
          setThemePref(sessionUser.theme);
          applyTheme(sessionUser.theme);
        }
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyTheme]);

  // Follow the operating system when the preference is "system".
  useEffect(() => {
    if (themePref !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [themePref, applyTheme]);

  const signIn = useCallback(
    async (nextUser: UserDTO) => {
      let merged = false;
      try {
        if (hasGuestProgress()) {
          await api("/api/me/merge", {
            method: "POST",
            json: {
              history: guestHistoryForMerge(),
              words: guestWordsForMerge(),
              dailySeconds: guestDailySeconds(),
            },
          });
          clearGuestData();
          merged = true;
        }
      } catch (error) {
        toast((error as Error).message || "Could not carry over guest progress. Your account is still ready.", "error");
      }
      setUser(nextUser);
      setThemePref(nextUser.theme);
      applyTheme(nextUser.theme);
      setDataVersion((v) => v + 1);
      setAuthLoading(false);
      if (merged) toast("Your guest reading moved to your account.", "success");
    },
    [applyTheme, toast],
  );

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      // Even if the request fails, clear the local view.
    }
    setUser(null);
    let pref: ThemePref = "system";
    try {
      const stored = window.localStorage.getItem(THEME_KEY);
      if (isThemePref(stored)) pref = stored;
    } catch {
      // ignore
    }
    setThemePref(pref);
    applyTheme(pref);
    setDataVersion((v) => v + 1);
    toast("You are logged out.", "info");
  }, [applyTheme, toast]);

  const refreshUser = useCallback(async () => {
    try {
      const { user: fresh } = await api<{ user: UserDTO | null }>("/api/auth/session");
      setUser(fresh);
      if (fresh) {
        setThemePref(fresh.theme);
        applyTheme(fresh.theme);
      }
      setDataVersion((v) => v + 1);
    } catch {
      // Keep the current user on a temporary network error.
    }
  }, [applyTheme]);

  const updateUser = useCallback(
    (nextUser: UserDTO) => {
      setUser(nextUser);
      if (nextUser.theme !== themePref) {
        setThemePref(nextUser.theme);
        applyTheme(nextUser.theme);
      }
      setDataVersion((v) => v + 1);
    },
    [applyTheme, themePref],
  );

  const changeTheme = useCallback(
    async (pref: ThemePref) => {
      setThemePref(pref);
      applyTheme(pref);
      try {
        window.localStorage.setItem(THEME_KEY, pref);
      } catch {
        // ignore
      }
      if (user) {
        setUser({ ...user, theme: pref });
        try {
          const { user: fresh } = await api<{ user: UserDTO }>("/api/me", { method: "PATCH", json: { theme: pref } });
          setUser(fresh);
        } catch (error) {
          toast((error as Error).message || "Could not save the theme.", "error");
        }
      }
    },
    [applyTheme, toast, user],
  );

  const bumpData = useCallback(() => setDataVersion((v) => v + 1), []);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      authLoading,
      dataVersion,
      themePref,
      resolvedTheme,
      toast,
      signIn,
      logout,
      refreshUser,
      updateUser,
      changeTheme,
      bumpData,
    }),
    [user, authLoading, dataVersion, themePref, resolvedTheme, toast, signIn, logout, refreshUser, updateUser, changeTheme, bumpData],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`} role="status">
            {t.kind === "success" ? <CheckCircle2 size={18} /> : t.kind === "error" ? <AlertCircle size={18} /> : <Info size={18} />}
            <span>{t.message}</span>
            <button
              type="button"
              className="toast-close"
              aria-label="Dismiss"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}
