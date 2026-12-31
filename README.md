# CurioRead

**Curious minds, clear reading.**

CurioRead is a Newsela-style English reading app. Every story is written at six CEFR levels (A1–C2), with the same facts and ideas in each version. Readers tap hard words for a simple explanation, save words to a personal list, practise them with spaced-repetition flashcards, listen to the text, and build a daily reading habit.

The app launches with 50 seeded articles across six categories, and has nine reading categories in total (Science, Nature, Technology, Life, Art, History, Philosophy, Psychology and Space). A server-side daily job publishes one new article for every category each morning, alternating between a current, web-researched story and a timeless evergreen explainer.

---

## Features

- **50 launch articles** balanced across Science, Nature, Technology, Life, Art and History.
- **Six versions of every article** (A1, A2, B1, B2, C1, C2), with the same facts and story.
- **Tap-a-word cards**: a simple definition written one level below the reader's level, an example sentence, pronunciation audio, and a **Save word** button.
- **Reader**: instant level tabs, hint underlines, reading time, listen-aloud with speed control, save article, resume position, light/dark theme.
- **Daily AI pipeline**: one new article per category every day (nine categories), alternating fresh web-researched stories and evergreen explainers, with Google Search grounding for current stories, quality checks, retries and automatic publishing.
- **Accounts**: email + password (minimum 8 characters), optional Google sign-in, email verification, password reset, guest mode that carries progress into a new account, 30-day “Remember me”, and a 10-minute lock after 5 wrong passwords.
- **Reading history**: category/level/date/status filters, stats, streaks, badges and a level suggestion.
- **Word list**: New / Learning / Known statuses, notes, search, filters and delete.
- **Flashcards**: 5–10 words a day, spaced repetition (1, 3, 7, 14, 30, 60 days; 10 minutes after “I don't know”).
- **Profile and settings**: name, level, daily goal, favourite subjects, theme, email change, password change, delete account.
- **Responsive, accessible UI** with self-hosted Fraunces + Manrope fonts and custom SVG cover art for every article.

---

## Tech stack

- Next.js 15 (App Router) + React 19 + TypeScript
- SQLite through `better-sqlite3` (file: `data/curioread.db`)
- Cookie sessions with `bcryptjs` password hashing
- Gemini REST API for article writing and topic discovery
- Custom `server.ts` host with the built-in daily scheduler
- Custom CSS (no UI framework)
- Resend REST API for email when configured; otherwise emails are stored in the database and the link is logged/shown for development
- Google OAuth 2.0 (authorization code flow) when configured

---

## Quick start

Requirements: Node.js 20 or newer, npm, and a Gemini API key.

```bash
npm install
cp .env.example .env
# Open .env and add GEMINI_API_KEY (see below)

npm run seed          # creates data/curioread.db with the 50 launch articles
npm run build
npm run start         # production server on http://localhost:3000
```

For development with hot reload, run `npm run dev` instead of `build` + `start`.

Open <http://localhost:3000>. The health check is at <http://localhost:3000/api/health>.

### Gemini API key

1. Go to <https://aistudio.google.com/apikey>.
2. Create a key and copy it.
3. Put it in `.env` as `GEMINI_API_KEY=...`. Never commit `.env`.
4. Keep `GEMINI_MODEL=gemini-3.1-flash-lite` unless Google retires that model. You can list available models with the Gemini API and change the value in `.env`.

The seed and daily jobs call Gemini once per article: the response contains the title, summary, all six versions, seven vocabulary entries and three quiz questions. The model is asked to use the same facts in every version.

---

## Environment variables

Copy `.env.example` to `.env`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `APP_URL` | Yes | Public base URL without trailing slash. Used for links in emails and the Google OAuth redirect URI. |
| `GEMINI_API_KEY` | Yes | Gemini API key for seeding and the daily pipeline. |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.1-flash-lite`. |
| `DAILY_JOB_TIME` | No | Daily scheduler time in server local time, 24-hour format. Default `06:00`. |
| `SCHEDULER_ENABLED` | No | Set `0` to disable the in-process scheduler. Default `1`. |
| `CRON_SECRET` | No | Enables `POST /api/cron/daily` with `Authorization: Bearer <secret>`. |
| `RESEND_API_KEY` | No | Sends real verification/reset emails through Resend. |
| `EMAIL_FROM` | No | Sender for Resend, e.g. `CurioRead <hello@yourdomain.com>`. |
| `GOOGLE_CLIENT_ID` | No | Google sign-in client ID. |
| `GOOGLE_CLIENT_SECRET` | No | Google sign-in client secret. |
| `DATABASE_PATH` | No | SQLite path. Default `data/curioread.db`. |
| `PORT` / `HOSTNAME` | No | Server bind settings. Default `3000` / `0.0.0.0`. |

### Email delivery

- **With `RESEND_API_KEY`**: set up a Resend account, verify your sending domain, and set `EMAIL_FROM` to an address on that domain. Verification and reset emails are sent immediately. `APP_URL` must be your real public URL so the links work.
- **Without a Resend key**: every email is recorded in the SQLite `email_outbox` table, written to the server log, and the signup/settings/forgot pages show a development link on screen. This is intended for local development and previews only.

### Google sign-in

1. In Google Cloud Console create an OAuth 2.0 Client ID (Web application).
2. Add the Authorized redirect URI: `{APP_URL}/api/auth/google/callback`.
3. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to `.env`.
4. Restart the server. If the values are missing, the button sends the reader back to `/login` with a clear “not set up” message instead of failing.

When a Google account has the same email as an existing CurioRead account, it is linked to that account. New Google accounts are marked email-verified immediately.

---

## Daily pipeline and scheduler

Every day at `DAILY_JOB_TIME` (default **06:00** server local time) the server publishes one article in every category: Science, Nature, Technology, Life, Art, History, Philosophy, Psychology and Space. The day number since 1 January 2026 alternates each category between a current story (grounded web research) and an evergreen explainer, so every category gets both kinds over time. Up to three categories are written in parallel.

The current story is discovered with Gemini + **Google Search grounding** (`google_search` tool). If grounding is unavailable or the API key's grounding quota returns 429, the pipeline logs a warning and falls back to live Google News RSS headlines for discovery, then writes the current article from those research notes without the search tool. The article still gets sources and goes through the same quality checks.

Quality rules before publishing:

- Six versions A1–C2 with the same facts; acceptable length ranges per level.
- Reading-time target around 4–7 minutes, aimed at about five minutes for a typical reader.
- Seven vocabulary entries, each with definitions for every reader level (no level labels shown in the UI).
- Three quiz questions with explanations.
- Numbers and factual claims in every version are checked against the research notes; retries happen when a draft fails.
- Versions are formatted into 4–6 short paragraphs for comfortable reading.

Operations:

- The pipeline writes progress and errors to `job_logs` and a `daily_runs` row. Errors never crash the server.
- Each article has a topic key tied to the date, so reruns skip articles already published for that day.
- The scheduler runs a catch-up job at startup if the scheduled time has already passed and today has no successful run.
- The job retries up to 3 times with backoff (60 seconds, 120 seconds, 180 seconds) inside the server.
- Articles are published automatically.

Manual run:

```bash
npm run daily                     # publish today's set (skips if already done)
npm run daily -- --force          # rerun today's set (already published categories are skipped)
npm run daily -- --categories=science,nature --attempts=2 --retry-ms=5000
npm run daily -- --current-file=data/research.json
```

`--current-file` lets you supply verified research when you want editorial control or when web discovery is unavailable. The JSON shape is:

```json
{
  "title": "Working headline",
  "angle": "One or two sentences about the story.",
  "facts": ["Self-contained factual sentence with names, dates and numbers.", "..."],
  "sourceUrls": ["https://direct-source-1", "https://direct-source-2"]
}
```

### External cron option

If your host pauses idle servers, set `CRON_SECRET` and call the endpoint from an external scheduled job:

```bash
curl -X POST https://your-domain.example/api/cron/daily \
  -H "Authorization: Bearer $CRON_SECRET"
```

The endpoint uses the same date keys, so it is safe if the built-in scheduler also runs.

---

## Reading levels and vocabulary

Approximate reading speed used for the displayed reading time (learner words per minute):

| Level | Name | Words/min | Typical version length |
| --- | --- | --- | --- |
| A1 | Starter | 40 | 145–175 words |
| A2 | Explorer | 42 | 150–180 words |
| B1 | Reader | 44 | 155–185 words |
| B2 | Confident | 46 | 165–195 words |
| C1 | Fluent | 48 | 175–205 words |
| C2 | Mastery | 50 | 185–215 words |

Vocabulary definitions are always one step simpler than the reader's chosen level: A1 → A1, A2 → A1, B1 → A2, B2 → B1, C1 → B2, C2 → C1. Word cards and flashcards never show the level label itself. A word's definitions and example are shared across all articles, so the same word always gives the same explanation.

The reader defaults to the user's saved level (B1 if none has been chosen). Guests can change level, and their level and progress carry over when they create an account.

---

## Seed data

```bash
npm run seed
```

- Idempotent: topics already in the database are skipped.
- Produces 50 articles (Science 8, Nature 8, Technology 8, Life 8, Art 9, History 9) with all six versions, seven vocabulary entries and three quiz questions each.
- Optional flags: `--limit=5`, `--category=science`, `--key=<topic-key>`, `--concurrency=2`.
- Publication dates are spread over the previous two weeks so the home page has recent stories immediately.
- To rebuild from scratch, stop the server, delete `data/curioread.db` (and its `-wal`/`-shm` files if present), then run `npm run seed` again.

`npm run paragraphs` is a maintenance script that adds paragraph breaks to any existing versions that were saved as a single block. It preserves word counts and leaves already-formatted versions unchanged.

---

## Project structure

```text
app/                    Next.js App Router pages and API routes
  api/                  auth, me, public articles/home/covers, cron, health
  article/[slug]/       Reader page
  category/[slug]/      Category listing
  library/              Reading history, stats, badges
  words/                Word list
  flashcards/           Daily flashcard review
  settings/             Profile and account settings
  login, signup, ...    Account flows
components/             Header, footer, reader, article cards, modals, providers
lib/
  ai/                   Gemini client, topics, research, article pipeline
  db.ts                 SQLite schema and helpers
  articles.ts           Article, history and stats queries
  auth.ts               Password hashing, sessions, tokens, login limits
  daily.ts              Daily job orchestration and retries
  email.ts              Email templates and delivery
  levels.ts             Level rules and reading-time calculation
  covers.ts             Per-article SVG cover art
server.ts               Next host + in-process daily scheduler
scripts/                seed.ts, daily.ts, paragraphs.ts
data/                   SQLite database (created at runtime; not committed)
```

### Data notes

- SQLite runs in WAL mode with foreign keys on. All timestamps are stored as ISO strings in UTC; day keys use the server's local date for scheduler/run bookkeeping and local midnight for reading streaks.
- Sessions are stored in the `sessions` table; the cookie is `HttpOnly`, `SameSite=Lax`, and secure when served over HTTPS. “Remember me” lasts 30 days; without it, 1 day.
- Verification links last 24 hours, reset links 30 minutes, and each token can be used once.
- The reader saves scroll position, progress, level and saved state for signed-in readers in SQLite, and in `localStorage` for guests (`curioread_guest_v1`). On login/signup, guest history, words and reading seconds are merged into the account.
- `POST /api/me/reading-time` adds reading seconds for the daily goal; the reader sends time while the tab is active.

---

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload (custom `server.ts`). |
| `npm run build` | Production build. |
| `npm run start` | Production server + scheduler. |
| `npm run typecheck` | TypeScript check without emitting files. |
| `npm run seed` | Seed the 50 launch articles. |
| `npm run daily` | Run the daily two-article job. |
| `npm run paragraphs` | Add paragraph breaks to older single-block versions. |

---

## Notes for production

- Set `APP_URL` to your HTTPS domain before configuring email or Google OAuth.
- Run one app instance per SQLite file. The built-in scheduler is safe against duplicate date keys, but two servers sharing one file will both attempt the daily job.
- Put the app behind a TLS-terminating reverse proxy or host that preserves `Host` and `X-Forwarded-*` headers. Redirects use those headers so sign-in, verification and password reset stay on the public domain.
- Keep `data/` on a persistent disk and back up `data/curioread.db`.
- Never commit `.env` or the database.
