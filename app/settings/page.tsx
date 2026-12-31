"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  KeyRound,
  Mail,
  Monitor,
  Moon,
  Palette,
  Save,
  ShieldAlert,
  Sun,
  Trash2,
  UserRound,
} from "lucide-react";
import Avatar from "@/components/Avatar";
import ConfirmModal from "@/components/ConfirmModal";
import { useApp } from "@/components/Providers";
import { api } from "@/lib/client";
import { AVATARS, CATEGORIES, LEVELS, LEVEL_INFO, type CategorySlug, type Level } from "@/lib/constants";
import type { UserDTO } from "@/lib/types";

type ThemePref = "light" | "dark" | "system";

interface ProfileForm {
  name: string;
  avatar: string;
  bio: string;
  readingLevel: Level;
  dailyGoal: number;
  favoriteCategories: CategorySlug[];
  reminderTime: string;
  notifyDaily: boolean;
  notifyStreak: boolean;
  autoSaveWords: boolean;
}

function formFromUser(u: UserDTO): ProfileForm {
  return {
    name: u.name,
    avatar: u.avatar,
    bio: u.bio,
    readingLevel: u.readingLevel,
    dailyGoal: u.dailyGoal,
    favoriteCategories: [...u.favoriteCategories],
    reminderTime: u.reminderTime,
    notifyDaily: u.notifyDaily,
    notifyStreak: u.notifyStreak,
    autoSaveWords: u.autoSaveWords,
  };
}

const SECTION_LINKS = [
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "reading", label: "Reading", icon: BookOpen },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "account", label: "Email", icon: Mail },
  { id: "security", label: "Password", icon: KeyRound },
  { id: "danger", label: "Delete account", icon: ShieldAlert },
];

const DEV_VERIFY_KEY = "curioread_dev_verify_url";

export default function SettingsPage() {
  const { user, authLoading, updateUser, changeTheme, themePref, logout, toast } = useApp();
  const router = useRouter();
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const initialisedFor = useRef<number | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error" | "info"; text: string } | null>(null);

  const [resending, setResending] = useState(false);
  const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Read status messages from the URL without needing a Suspense boundary.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("verified") === "1") setNotice({ kind: "success", text: "Your email address is verified. Thank you!" });
    else if (params.get("verify") === "invalid") setNotice({ kind: "error", text: "That verification link is invalid or has expired. Request a new one below." });
    else if (params.get("welcome") === "1") setNotice({ kind: "success", text: "Welcome to CurioRead! Your account is ready. Check your inbox for the verification link." });
    try {
      const stored = window.sessionStorage.getItem(DEV_VERIFY_KEY);
      if (stored) {
        setDevVerifyUrl(stored);
        window.sessionStorage.removeItem(DEV_VERIFY_KEY);
      }
    } catch {
      // ignore storage errors
    }
    if (params.toString()) window.history.replaceState({}, "", "/settings");
  }, []);

  // Fill the form once per account.
  useEffect(() => {
    if (user && initialisedFor.current !== user.id) {
      initialisedFor.current = user.id;
      setForm(formFromUser(user));
    }
    if (!user && !authLoading) initialisedFor.current = null;
  }, [user, authLoading]);

  if (authLoading) {
    return (
      <div className="container page-shell">
        <div className="skeleton" style={{ height: 46, width: 260 }} />
        <div className="skeleton" style={{ height: 300, marginTop: 24 }} />
      </div>
    );
  }

  if (!user || !form) {
    return (
      <div className="container page-shell">
        <div className="empty-panel" style={{ marginTop: 36 }}>
          <UserRound size={28} />
          <h3>Log in to open your settings</h3>
          <p>Profiles, reading level, reminders, and account security live inside your free CurioRead account.</p>
          <div className="empty-actions">
            <Link href="/login" className="btn btn-primary">Log in</Link>
            <Link href="/signup" className="btn btn-secondary">Create a free account</Link>
          </div>
        </div>
      </div>
    );
  }

  const patchForm = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const toggleFavorite = (slug: CategorySlug) => {
    setForm((prev) => {
      if (!prev) return prev;
      const has = prev.favoriteCategories.includes(slug);
      return {
        ...prev,
        favoriteCategories: has ? prev.favoriteCategories.filter((c) => c !== slug) : [...prev.favoriteCategories, slug],
      };
    });
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast("Please add a name.", "error");
      return;
    }
    setSavingProfile(true);
    try {
      const { user: fresh } = await api<{ user: UserDTO }>("/api/me", {
        method: "PATCH",
        json: {
          name: form.name.trim(),
          avatar: form.avatar,
          bio: form.bio,
          readingLevel: form.readingLevel,
          dailyGoal: form.dailyGoal,
          favoriteCategories: form.favoriteCategories,
          reminderTime: form.reminderTime,
          notifyDaily: form.notifyDaily,
          notifyStreak: form.notifyStreak,
          autoSaveWords: form.autoSaveWords,
        },
      });
      updateUser(fresh);
      setForm(formFromUser(fresh));
      toast("Profile saved.", "success");
    } catch (err) {
      toast((err as Error).message || "Could not save your profile.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const resendVerification = async () => {
    setResending(true);
    try {
      const res = await api<{ delivered: boolean; devVerifyUrl?: string | null }>("/api/auth/resend-verification", { method: "POST" });
      setDevVerifyUrl(res.devVerifyUrl ?? null);
      setNotice({
        kind: "info",
        text: res.delivered
          ? `A new verification email is on its way to ${user.email}.`
          : "Email delivery is not configured, so the verification link is shown below in this development setup.",
      });
    } catch (err) {
      setNotice({ kind: "error", text: (err as Error).message || "Could not resend the email." });
    } finally {
      setResending(false);
    }
  };

  const changeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setSavingEmail(true);
    try {
      const res = await api<{ user: UserDTO; delivered: boolean; devVerifyUrl?: string | null }>("/api/me/email", {
        method: "POST",
        json: { newEmail, password: emailPassword },
      });
      updateUser(res.user);
      setDevVerifyUrl(res.devVerifyUrl ?? null);
      setNewEmail("");
      setEmailPassword("");
      setNotice({
        kind: "success",
        text: res.delivered
          ? "Email updated. We sent a verification link to your new address."
          : "Email updated. Email delivery is not configured, so the verification link is shown below in this development setup.",
      });
      toast("Email address updated.", "success");
    } catch (err) {
      setEmailError((err as Error).message || "Could not change your email.");
    } finally {
      setSavingEmail(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (newPassword.length < 8) {
      setPasswordError("Your new password needs at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("The two new passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      await api("/api/me/password", { method: "POST", json: { currentPassword, newPassword } });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast("Password updated.", "success");
    } catch (err) {
      setPasswordError((err as Error).message || "Could not change your password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const deleteAccount = async () => {
    setDeleteError(null);
    setDeleting(true);
    try {
      await api("/api/me", { method: "DELETE", json: { confirm: deleteConfirm, password: deletePassword } });
      await logout();
      router.push("/");
    } catch (err) {
      setDeleteError((err as Error).message || "Could not delete your account.");
      setDeleting(false);
    }
  };

  return (
    <div className="container page-shell settings-page">
      <header className="page-head">
        <div>
          <span className="section-eyebrow">Your account</span>
          <h1>Profile &amp; settings</h1>
          <p>Make CurioRead fit you: your level, your daily rhythm, your favourite subjects, and how the page looks.</p>
        </div>
        <div className="settings-user-chip">
          <Avatar avatar={form.avatar} size={44} />
          <div>
            <strong>{form.name || "Reader"}</strong>
            <span>{user.email}</span>
          </div>
        </div>
      </header>

      {notice && (
        <div className={`alert alert-${notice.kind} settings-notice`} role="status">
          {notice.kind === "success" ? <CheckCircle2 size={18} /> : notice.kind === "error" ? <AlertTriangle size={18} /> : <Mail size={18} />}
          <span>{notice.text}</span>
        </div>
      )}

      {!user.emailVerified && (
        <div className="verify-card">
          <div className="verify-card-icon"><Mail size={20} /></div>
          <div>
            <strong>Your email is not verified yet</strong>
            <p>
              We sent a link to <strong>{user.email}</strong>. Verifying helps you recover your account if you forget your password.
            </p>
            {devVerifyUrl && (
              <a href={devVerifyUrl} className="btn btn-secondary btn-sm" target="_blank" rel="noreferrer" style={{ marginTop: 8 }}>
                Open verification link (development mode)
              </a>
            )}
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={resendVerification} disabled={resending}>
            {resending ? "Sending…" : "Resend email"}
          </button>
        </div>
      )}

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTION_LINKS.map((s) => {
            const Icon = s.icon;
            return (
              <a key={s.id} href={`#${s.id}`} className={s.id === "danger" ? "danger" : ""}>
                <Icon size={16} /> {s.label}
              </a>
            );
          })}
        </nav>

        <div className="settings-main">
          {/* ---------------- Profile ---------------- */}
          <section className="settings-card" id="profile">
            <div className="settings-card-head">
              <span className="settings-card-icon"><UserRound size={20} /></span>
              <div>
                <h2>Profile</h2>
                <p>How you appear in CurioRead, and the default reading level for every new story.</p>
              </div>
            </div>

            <form className="settings-form" onSubmit={saveProfile}>
              <div className="field">
                <span className="field-label">Avatar</span>
                <div className="avatar-picker" role="radiogroup" aria-label="Choose an avatar">
                  {AVATARS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      role="radio"
                      aria-checked={form.avatar === a.id}
                      aria-label={a.label}
                      className={`avatar-choice ${form.avatar === a.id ? "active" : ""}`}
                      onClick={() => patchForm("avatar", a.id)}
                      title={a.label}
                    >
                      <Avatar avatar={a.id} size={40} />
                      {form.avatar === a.id && <span className="avatar-check"><Check size={11} /></span>}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="settings-name">Name</label>
                  <input
                    id="settings-name"
                    className="input"
                    value={form.name}
                    maxLength={60}
                    onChange={(e) => patchForm("name", e.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                  />
                </div>
                <div className="field">
                  <label htmlFor="settings-bio">Short bio</label>
                  <input
                    id="settings-bio"
                    className="input"
                    value={form.bio}
                    maxLength={300}
                    onChange={(e) => patchForm("bio", e.target.value)}
                    placeholder="A few words about you (optional)"
                  />
                </div>
              </div>
              <p className="field-hint">{form.bio.length}/300 characters. Only you can see your bio and email.</p>

              <div className="field">
                <span className="field-label">Default reading level</span>
                <p className="field-hint">New articles open at this level. You can still switch tabs inside any story.</p>
                <div className="level-options" role="radiogroup" aria-label="Default reading level">
                  {LEVELS.map((l) => (
                    <button
                      key={l}
                      type="button"
                      role="radio"
                      aria-checked={form.readingLevel === l}
                      className={`level-option ${form.readingLevel === l ? "active" : ""}`}
                      onClick={() => patchForm("readingLevel", l)}
                    >
                      <b>{l}</b>
                      <span>{LEVEL_INFO[l].name}</span>
                      <small>{LEVEL_INFO[l].blurb}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="settings-goal">Daily goal: {form.dailyGoal} minutes</label>
                  <input
                    id="settings-goal"
                    type="range"
                    min={5}
                    max={60}
                    step={5}
                    value={form.dailyGoal}
                    onChange={(e) => patchForm("dailyGoal", Number(e.target.value))}
                    className="range"
                  />
                  <div className="range-labels"><span>5 min</span><span>30 min</span><span>60 min</span></div>
                  <p className="field-hint">A gentle target for reading time each day. Five minutes is a great start.</p>
                </div>
                <div className="field">
                  <span className="field-label">Favourite categories</span>
                  <p className="field-hint">We use these to shape your recommendations on the home page.</p>
                  <div className="chip-options" role="group" aria-label="Favourite categories">
                    {CATEGORIES.map((c) => {
                      const active = form.favoriteCategories.includes(c.slug);
                      return (
                        <button
                          key={c.slug}
                          type="button"
                          aria-pressed={active}
                          className={`choice-chip ${active ? "active" : ""}`}
                          style={{ "--cat": c.color } as React.CSSProperties}
                          onClick={() => toggleFavorite(c.slug)}
                        >
                          {active && <Check size={13} />} {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="toggle-list">
                <label className="toggle-row">
                  <span className="toggle-icon"><Bell size={18} /></span>
                  <span className="toggle-copy">
                    <strong>Daily reading reminder</strong>
                    <small>Show a gentle reminder on CurioRead if you have not read by this time.</small>
                  </span>
                  <input
                    type="checkbox"
                    className="switch"
                    checked={form.notifyDaily}
                    onChange={(e) => patchForm("notifyDaily", e.target.checked)}
                    aria-label="Daily reading reminder"
                  />
                </label>
                {form.notifyDaily && (
                  <div className="reminder-time-row">
                    <label htmlFor="settings-reminder">Reminder time</label>
                    <input
                      id="settings-reminder"
                      type="time"
                      className="input"
                      value={form.reminderTime}
                      onChange={(e) => patchForm("reminderTime", e.target.value)}
                    />
                  </div>
                )}
                <label className="toggle-row">
                  <span className="toggle-icon"><Bell size={18} /></span>
                  <span className="toggle-copy">
                    <strong>Streak nudges</strong>
                    <small>Celebrate milestones and remind you before a reading streak slips away.</small>
                  </span>
                  <input
                    type="checkbox"
                    className="switch"
                    checked={form.notifyStreak}
                    onChange={(e) => patchForm("notifyStreak", e.target.checked)}
                    aria-label="Streak nudges"
                  />
                </label>
                <label className="toggle-row">
                  <span className="toggle-icon"><BookOpen size={18} /></span>
                  <span className="toggle-copy">
                    <strong>Auto-save tapped words</strong>
                    <small>When you tap an underlined word, add it to your word list straight away.</small>
                  </span>
                  <input
                    type="checkbox"
                    className="switch"
                    checked={form.autoSaveWords}
                    onChange={(e) => patchForm("autoSaveWords", e.target.checked)}
                    aria-label="Auto-save tapped words"
                  />
                </label>
              </div>

              <div className="settings-save-row">
                <button type="submit" className="btn btn-primary btn-lg" disabled={savingProfile}>
                  <Save size={17} /> {savingProfile ? "Saving…" : "Save changes"}
                </button>
              </div>
            </form>
          </section>

          {/* ---------------- Reading info ---------------- */}
          <section className="settings-card" id="reading">
            <div className="settings-card-head">
              <span className="settings-card-icon"><BookOpen size={20} /></span>
              <div>
                <h2>Your reading</h2>
                <p>A quick look at the level you are on and where your progress lives.</p>
              </div>
            </div>
            <div className="reading-info-grid">
              <div className="reading-info-box">
                <span className="level-badge">{user.readingLevel}</span>
                <strong>{LEVEL_INFO[user.readingLevel].name}</strong>
                <p>{LEVEL_INFO[user.readingLevel].blurb}</p>
              </div>
              <div className="reading-info-box">
                <strong>Daily goal</strong>
                <p>{user.dailyGoal} minutes of reading a day. Your tracked time appears on the Reading history page.</p>
                <Link href="/library" className="link-arrow">Open reading history <ArrowRight size={14} /></Link>
              </div>
              <div className="reading-info-box">
                <strong>Word list &amp; flashcards</strong>
                <p>Saved words get meanings one step simpler than your level. Flashcards review five to ten of them each day.</p>
                <Link href="/words" className="link-arrow">Open word list <ArrowRight size={14} /></Link>
              </div>
            </div>
          </section>

          {/* ---------------- Appearance ---------------- */}
          <section className="settings-card" id="appearance">
            <div className="settings-card-head">
              <span className="settings-card-icon"><Palette size={20} /></span>
              <div>
                <h2>Appearance</h2>
                <p>Choose the theme that feels best for your eyes. It changes immediately and saves to your account.</p>
              </div>
            </div>
            <div className="theme-options" role="radiogroup" aria-label="Theme">
              {([
                { id: "light", label: "Light", note: "Warm cream paper", icon: Sun },
                { id: "dark", label: "Dark", note: "Calm midnight blue", icon: Moon },
                { id: "system", label: "System", note: "Follows your device", icon: Monitor },
              ] as { id: ThemePref; label: string; note: string; icon: typeof Sun }[]).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={themePref === t.id}
                    className={`theme-option theme-${t.id} ${themePref === t.id ? "active" : ""}`}
                    onClick={() => void changeTheme(t.id)}
                  >
                    <span className="theme-preview" aria-hidden="true">
                      <span className="tp-bar" />
                      <span className="tp-line w70" />
                      <span className="tp-line w50" />
                      <span className="tp-dot" />
                    </span>
                    <span className="theme-meta">
                      <strong><Icon size={16} /> {t.label}</strong>
                      <small>{t.note}</small>
                    </span>
                    {themePref === t.id && <span className="theme-check"><Check size={13} /></span>}
                  </button>
                );
              })}
            </div>
          </section>

          {/* ---------------- Email ---------------- */}
          <section className="settings-card" id="account">
            <div className="settings-card-head">
              <span className="settings-card-icon"><Mail size={20} /></span>
              <div>
                <h2>Email address</h2>
                <p>
                  Current email: <strong>{user.email}</strong>{" "}
                  {user.emailVerified ? <span className="verified-pill"><Check size={12} /> Verified</span> : <span className="unverified-pill">Not verified</span>}
                </p>
              </div>
            </div>
            <form className="settings-form" onSubmit={changeEmail}>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="new-email">New email address</label>
                  <input
                    id="new-email"
                    type="email"
                    className="input"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="email-password">Current password</label>
                  <input
                    id="email-password"
                    type="password"
                    className="input"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    placeholder="Leave blank for Google-only accounts"
                    autoComplete="current-password"
                  />
                </div>
              </div>
              {emailError && <div className="alert alert-error" role="alert"><AlertTriangle size={17} /><span>{emailError}</span></div>}
              <p className="field-hint">We will send a fresh verification link to the new address.</p>
              <div className="settings-save-row">
                <button type="submit" className="btn btn-navy" disabled={savingEmail}>
                  {savingEmail ? "Updating…" : "Change email"}
                </button>
              </div>
            </form>
          </section>

          {/* ---------------- Password ---------------- */}
          <section className="settings-card" id="security">
            <div className="settings-card-head">
              <span className="settings-card-icon"><KeyRound size={20} /></span>
              <div>
                <h2>Password</h2>
                <p>Use at least 8 characters. A short phrase you can remember is stronger than one word.</p>
              </div>
            </div>
            <form className="settings-form" onSubmit={changePassword}>
              <div className="field">
                <label htmlFor="current-password">Current password</label>
                <input
                  id="current-password"
                  type="password"
                  className="input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Leave blank if you only sign in with Google"
                  autoComplete="current-password"
                />
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="new-password">New password</label>
                  <input
                    id="new-password"
                    type="password"
                    className="input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                  />
                </div>
                <div className="field">
                  <label htmlFor="confirm-password">Confirm new password</label>
                  <input
                    id="confirm-password"
                    type="password"
                    className="input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Type it again"
                    autoComplete="new-password"
                  />
                </div>
              </div>
              {passwordError && <div className="alert alert-error" role="alert"><AlertTriangle size={17} /><span>{passwordError}</span></div>}
              <div className="settings-save-row">
                <button type="submit" className="btn btn-navy" disabled={savingPassword}>
                  {savingPassword ? "Updating…" : "Change password"}
                </button>
              </div>
            </form>
          </section>

          {/* ---------------- Danger zone ---------------- */}
          <section className="settings-card danger-card" id="danger">
            <div className="settings-card-head">
              <span className="settings-card-icon danger"><Trash2 size={20} /></span>
              <div>
                <h2>Delete account</h2>
                <p>This permanently removes your account and everything inside it. There is no undo.</p>
              </div>
            </div>
            <p className="danger-copy">
              Deleting your account erases your profile, reading history, reading positions, saved words, notes, flashcard
              schedule, streaks, and reading time. It cannot be restored later.
            </p>
            <button
              type="button"
              className="btn btn-danger-ghost"
              onClick={() => {
                setDeleteConfirm("");
                setDeletePassword("");
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              <Trash2 size={16} /> Delete my account
            </button>
          </section>
        </div>
      </div>

      <ConfirmModal
        open={deleteOpen}
        title="Delete your CurioRead account?"
        description={
          <p>
            This removes <strong>{user.email}</strong> and all of your reading history, saved words, notes, flashcard progress,
            and stats. This action is permanent.
          </p>
        }
        confirmLabel="Delete account forever"
        danger
        loading={deleting}
        confirmDisabled={deleteConfirm !== "DELETE"}
        onCancel={() => {
          if (!deleting) setDeleteOpen(false);
        }}
        onConfirm={deleteAccount}
      >
        <div className="delete-form">
          <div className="field">
            <label htmlFor="delete-confirm">Type DELETE to confirm</label>
            <input
              id="delete-confirm"
              className="input"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor="delete-password">Current password</label>
            <input
              id="delete-password"
              type="password"
              className="input"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Leave blank for Google-only accounts"
              autoComplete="current-password"
            />
          </div>
          {deleteError && <div className="alert alert-error" role="alert"><AlertTriangle size={17} /><span>{deleteError}</span></div>}
        </div>
      </ConfirmModal>
    </div>
  );
}
