"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Lock } from "lucide-react";
import AuthShell, { AuthSwitch } from "@/components/AuthShell";
import { api, ApiError } from "@/lib/client";

export default function ResetPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("token") ?? "";
    setToken(t);
    if (!t) setError("This reset link is incomplete. Request a new one from the Forgot password page.");
  }, []);

  const longEnough = password.length >= 8;
  const matches = password.length > 0 && password === confirm;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("This reset link is incomplete. Request a new one.");
      return;
    }
    if (!longEnough) {
      setError("Your new password needs at least 8 characters.");
      return;
    }
    if (!matches) {
      setError("The two passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await api("/api/auth/reset", { method: "POST", json: { token, password } });
      setDone(true);
      window.setTimeout(() => router.push("/login?reset=1"), 900);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reset your password. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="New password"
      title="Choose a fresh password."
      subtitle="Pick something you can remember, with at least 8 characters. After the reset, all old sessions are signed out."
      footer={<AuthSwitch text="Need a new link?" href="/forgot" linkText="Request another reset email" />}
    >
      {done ? (
        <div className="alert alert-success" role="status">
          <Check size={18} />
          <span>Your password is changed. Taking you to the login page…</span>
        </div>
      ) : (
        <>
          {error && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="reset-password">New password</label>
              <div className="input-icon-wrap">
                <Lock size={17} />
                <input
                  id="reset-password"
                  type="password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  required
                />
              </div>
              <span className={`password-rule ${longEnough ? "ok" : ""}`}>
                <span className="rule-dot">{longEnough && <Check size={11} />}</span>
                {longEnough ? "8 characters or more. Looks good." : "Use at least 8 characters."}
              </span>
            </div>
            <div className="field">
              <label htmlFor="reset-confirm">Confirm new password</label>
              <div className="input-icon-wrap">
                <Lock size={17} />
                <input
                  id="reset-confirm"
                  type="password"
                  className="input"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Type it again"
                  autoComplete="new-password"
                  required
                />
              </div>
              {confirm.length > 0 && !matches && <span className="password-rule">The passwords do not match yet.</span>}
            </div>
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting || !token}>
              {submitting ? "Saving…" : "Set new password"}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
