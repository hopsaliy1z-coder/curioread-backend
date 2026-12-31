"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock, Mail } from "lucide-react";
import AuthShell, { AuthDivider, AuthSwitch, GoogleButton } from "@/components/AuthShell";
import { useApp } from "@/components/Providers";
import { api, ApiError } from "@/lib/client";
import type { UserDTO } from "@/lib/types";
import Avatar from "@/components/Avatar";

const GOOGLE_ERRORS: Record<string, string> = {
  google_not_configured: "Google sign-in is not set up in this environment yet. Use your email and password below.",
  google_state: "The Google sign-in request expired. Please try again.",
  google_cancelled: "Google sign-in was cancelled.",
  google_token: "Google could not complete the sign-in. Please try again.",
  google_profile: "We could not read your Google profile. Please try again.",
  google_email: "Google did not share a verified email address.",
  google_failed: "Google sign-in failed. Please try again or use email.",
};

export default function LoginPage() {
  const { user, signIn, logout } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "info"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [nextPath, setNextPath] = useState("/");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("verified") === "1") setNotice({ kind: "success", text: "Your email is verified. You can log in now." });
    if (params.get("reset") === "1") setNotice({ kind: "success", text: "Password changed. Log in with your new password." });
    const err = params.get("error");
    if (err) setError(GOOGLE_ERRORS[err] ?? "Sign-in failed. Please try again.");
    const e = params.get("email");
    if (e) setEmail(e);
    const next = params.get("next");
    if (next && next.startsWith("/") && !next.startsWith("//")) setNextPath(next);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api<{ user: UserDTO }>("/api/auth/login", {
        method: "POST",
        json: { email: email.trim(), password, remember },
      });
      await signIn(res.user);
      router.push(nextPath);
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
      else setError("Could not log in. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Good to see you again."
      subtitle="Log in to keep your reading place, word list, streak, and flashcards. Your next story is waiting."
      footer={<AuthSwitch text="New to CurioRead?" href="/signup" linkText="Create a free account" />}
    >
      {user && (
        <div className="alert alert-info" style={{ marginBottom: 14 }}>
          <Avatar avatar={user.avatar} size={26} />
          <span style={{ flex: 1 }}>
            You are already logged in as <strong>{user.name || user.email}</strong>.
          </span>
          <Link href="/" className="auth-inline-link">Go to Discover</Link>
          <button type="button" className="auth-inline-link" onClick={() => void logout()}>Log out</button>
        </div>
      )}

      {notice && (
        <div className={`alert alert-${notice.kind}`} role="status" style={{ marginBottom: 14 }}>
          <CheckCircle2 size={18} />
          <span>{notice.text}</span>
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <GoogleButton label="Log in with Google" />
      <AuthDivider />

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="login-email">Email address</label>
          <div className="input-icon-wrap">
            <Mail size={17} />
            <input
              id="login-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>
        </div>
        <div className="field">
          <div className="label-row">
            <label htmlFor="login-password">Password</label>
            <Link href="/forgot" className="forgot-link">Forgot password?</Link>
          </div>
          <div className="input-icon-wrap password-wrap">
            <Lock size={17} />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              autoComplete="current-password"
              required
            />
            <button type="button" className="password-toggle" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <label className="check-row">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span>
            <strong>Remember me for 30 days</strong>
            <small>Leave this off on a shared computer. You will be logged out after one day.</small>
          </span>
        </label>

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
          {submitting ? "Logging in…" : "Log in"}
        </button>
      </form>
      <p className="auth-small-note">After 5 wrong passwords, login is locked for 10 minutes to protect your account.</p>
    </AuthShell>
  );
}
