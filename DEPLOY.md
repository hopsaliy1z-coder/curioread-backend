# CurioRead backend deploy

## 1) Prepare
- Copy `.env.production.example` to `.env` and fill values.
- Keep `DATABASE_PATH=/data/curioread.db` and mount a persistent disk at `/data`.

## 2) Fly.io (recommended)
1. Install flyctl: https://fly.io/docs/hands-on/install-flyctl/
2. `fly auth login`
3. `fly launch --no-deploy` (use existing fly.toml)
4. `fly volumes create curioread_data --size 1 --region iad`
5. Set secrets: `fly secrets set GEMINI_API_KEY=... CLOUDFLARE_API_TOKEN=... ...`
6. `fly deploy`

## 3) Render (alternative)
- Connect the repo in Render, choose "Docker", use render.yaml.
- Add env vars in the Render dashboard.
- Add a disk mounted at `/data`.

## 4) After deploy
- Set the showcase site to use the backend:
  - In the browser: `localStorage.setItem("curioread_push_api_base", "https://your-backend-domain.example")`
  - Or set `window.CURIOREAD_PUSH_API_BASE` before loading showcase.js.
- The scheduler runs daily at `DAILY_JOB_TIME` (default 06:00 server local time).
- If the host sleeps, set `CRON_SECRET` and call `POST /api/cron/daily` from an external cron.
