import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { createServer } from "node:http";

// Load .env before any app module reads process.env.
const envPath = path.join(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  try {
    process.loadEnvFile(envPath);
  } catch (error) {
    console.warn("[server] Could not load .env:", (error as Error).message);
  }
}

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT || 3000);
const hostname = process.env.HOSTNAME || "0.0.0.0";

const next = (await import("next")).default;
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
await app.prepare();

const server = createServer((req, res) => {
  handle(req, res).catch((error) => {
    console.error("[server] request failed", error);
    if (!res.headersSent) res.statusCode = 500;
    res.end("Something went wrong.");
  });
});

server.listen(port, hostname, () => {
  console.log(`[server] CurioRead ${dev ? "dev" : "production"} server: http://localhost:${port}`);
  void startScheduler();
});

// ---------------------------------------------------------------------------
// Built-in daily scheduler
// ---------------------------------------------------------------------------
let schedulerTimer: NodeJS.Timeout | null = null;
let jobRunning = false;

function localKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseJobTime(raw: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!match) return { hour: 6, minute: 0 };
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return { hour: 6, minute: 0 };
  return { hour, minute };
}

async function startScheduler() {
  try {
    const { getDb, dayKey } = await import("./lib/db");
    const { hasSuccessfulRun, runDailyWithRetries } = await import("./lib/daily");
    getDb();
    if (process.env.SCHEDULER_ENABLED === "0") {
      console.log("[scheduler] Disabled by SCHEDULER_ENABLED=0.");
      return;
    }
    const rawTime = process.env.DAILY_JOB_TIME || "06:00";
    const { hour, minute } = parseJobTime(rawTime);
    console.log(`[scheduler] Daily job time: ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} (server local time).`);

    const runJob = async (reason: string) => {
      if (jobRunning) {
        console.log("[scheduler] A daily job is already running; skipping this trigger.");
        return;
      }
      jobRunning = true;
      console.log(`[scheduler] Daily job started (${reason}).`);
      try {
        const result = await runDailyWithRetries({ force: false, maxAttempts: 3, retryBaseMs: 60_000 });
        console.log(result.skipped ? `[scheduler] ${result.message}` : `[scheduler] ${result.message}`);
      } catch (error) {
        console.error("[scheduler] Daily job failed after retries:", (error as Error).message);
      } finally {
        jobRunning = false;
      }
    };

    const nextTarget = (from: Date): Date => {
      const target = new Date(from);
      target.setHours(hour, minute, 0, 0);
      if (target.getTime() <= from.getTime()) target.setDate(target.getDate() + 1);
      return target;
    };

    const scheduleNext = () => {
      const now = new Date();
      const target = nextTarget(now);
      const delay = target.getTime() - now.getTime();
      const hours = Math.floor(delay / 3_600_000);
      const minutes = Math.round((delay % 3_600_000) / 60_000);
      console.log(`[scheduler] Next daily job: ${target.toString()} (in ${hours}h ${minutes}m).`);
      schedulerTimer = setTimeout(async () => {
        await runJob("scheduled");
        scheduleNext();
      }, delay);
      schedulerTimer.unref?.();
    };

    // Catch up if the server was down at the scheduled time, or started later in the day.
    const todayTarget = new Date();
    todayTarget.setHours(hour, minute, 0, 0);
    const runDate = localKey(new Date());
    if (new Date() >= todayTarget && !hasSuccessfulRun(runDate)) {
      console.log(`[scheduler] No successful run for ${runDate} yet; running the daily job now.`);
      await runJob("catch-up");
      scheduleNext();
    } else {
      scheduleNext();
    }

    // Keep the variable referenced so linters do not remove the timer.
    void schedulerTimer;
    void dayKey;
  } catch (error) {
    console.error("[scheduler] Could not start the scheduler:", error);
  }
}

function shutdown(signal: string) {
  console.log(`[server] ${signal} received; shutting down.`);
  if (schedulerTimer) clearTimeout(schedulerTimer);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 4000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
