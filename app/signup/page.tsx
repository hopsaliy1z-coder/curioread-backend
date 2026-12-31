"use client";

import { useState } from "react";
import { AlertCircle, Check, Eye, EyeOff, Lock, Mail, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import AuthShell, { AuthDivider, AuthSwitch, GoogleButton } from "@/components/AuthShell";
import { useApp } from "@/components/Providers";
import { api, ApiError } from "@/lib/client";
import type { UserDTO } from "@/lib/types";

const DEV_VERIFY_KEY = "curioread_dev_verify_url";

export default function SignupPage() {
  const { signIn } = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const longEnough = password.length >= 8;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (!longEnough) {
      setError("Your password needs at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api<{ user: UserDTO; devVerifyUrl?: string | null }>("/api/auth/signup", {
        method: "POST",
        json: { name: name.trim(), email: email.trim(), password },
      });
      try {
        if (res.devVerifyUrl) window.sessionStorage.setItem(DEV_VERIFY_KEY, res.devVerifyUrl);
      } catch {
        // sessionStorage may be unavailable; the verification email or resend button still works.
      }
      await signIn(res.user);
      router.push("/settings?welcome=1");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create your account. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Join CurioRead"
      title="Start your reading habit today."
      subtitle="Create a free account to keep your place, collect words, review flashcards, and build a streak. It takes less than a minute."
      footer={<AuthSwitch text="Already have an account?" href="/login" linkText="Log in" />}
    >
      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <GoogleButton label="Sign up with Google" />
      <AuthDivider />

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="signup-name">Your name</label>
          <div className="input-icon-wrap">
            <UserRound size={17} />
            <input
              id="signup-name"
              type="text"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="What should we call you?"
              autoComplete="name"
              maxLength={60}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="signup-email">Email address</label>
          <div className="input-icon-wrap">
            <Mail size={17} />
            <input
              id="signup-email"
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
          <label htmlFor="signup-password">Password</label>
          <div className="input-icon-wrap password-wrap">
            <Lock size={17} />
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              required
              aria-describedby="password-rule"
            />
            <button type="button" className="password-toggle" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <span id="password-rule" className={`password-rule ${longEnough ? "ok" : ""}`}>
            <span className="rule-dot">{longEnough && <Check size={11} />}</span>
            {longEnough ? "8 characters or more. Looks good." : "Use at least 8 characters."}
          </span>
        </div>

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
          {submitting ? "Creating your account…" : "Create my free account"}
        </button>
      </form>
      <p className="auth-small-note">
        We will send a verification link to your email. Reading without an account is always allowed; you can also start as a
        guest and join later without losing your progress.
      </p>
    </AuthShell>
  );
}
