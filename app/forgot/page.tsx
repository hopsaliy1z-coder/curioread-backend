"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Mail } from "lucide-react";
import AuthShell, { AuthSwitch } from "@/components/AuthShell";
import { api, ApiError } from "@/lib/client";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("email");
    if (e) setEmail(e);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setDevResetUrl(null);
    if (!email.trim()) {
      setError("Enter the email address for your account.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api<{ ok: boolean; message: string; devResetUrl?: string | null }>("/api/auth/forgot", {
        method: "POST",
        json: { email: email.trim() },
      });
      setMessage(res.message);
      setDevResetUrl(res.devResetUrl ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send the reset email. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Forgot password"
      title="Let’s get you back in."
      subtitle="Enter your email address and we will send you a link to choose a new password. The link works for 30 minutes."
      footer={<AuthSwitch text="Remembered it?" href="/login" linkText="Back to log in" />}
    >
      {message && (
        <div className="alert alert-success" role="status" style={{ marginBottom: 14 }}>
          <CheckCircle2 size={18} />
          <div>
            <span>{message}</span>
            {devResetUrl && (
              <div style={{ marginTop: 9 }}>
                <a href={devResetUrl} className="btn btn-secondary btn-sm">Open reset link (development mode)</a>
              </div>
            )}
          </div>
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="forgot-email">Email address</label>
          <div className="input-icon-wrap">
            <Mail size={17} />
            <input
              id="forgot-email"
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
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
          {submitting ? "Sending…" : "Send reset link"}
        </button>
      </form>
      <p className="auth-small-note">
        For your privacy, the message is the same whether or not an account exists for that email.
      </p>
    </AuthShell>
  );
}
