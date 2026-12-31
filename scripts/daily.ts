import fs from "node:fs";
import path from "node:path";

function loadEnv() {
  const envPath = path.join(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    try {
      process.loadEnvFile(envPath);
    } catch (error) {
      console.warn("Could not load .env:", (error as Error).message);
    }
  }
}
loadEnv();

const { runDailyWithRetries } = await import("../lib/daily");
const { hasGeminiKey } = await import("../lib/ai/gemini");
const { getDb, logJob } = await import("../lib/db");

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}

if (!hasGeminiKey()) {
  console.error("GEMINI_API_KEY is missing. Add it to .env before running the daily job.");
  process.exit(1);
}

getDb();
const force = process.argv.includes("--force");
const maxAttempts = Number(arg("attempts") ?? 3);
const retryBaseMs = Number(arg("retry-ms") ?? process.env.DAILY_RETRY_BASE_MS ?? 60_000);
const currentFile = arg("current-file") ?? process.env.CURRENT_OVERRIDE_FILE;
let currentOverride;
if (currentFile) {
  const filePath = path.resolve(process.cwd(), currentFile);
  currentOverride = JSON.parse(fs.readFileSync(filePath, "utf8"));
  console.log(`Daily: using fresh-topic research from ${filePath}`);
}
const categoriesOverride = arg("categories")?.split(",").filter(Boolean);
const concurrency = arg("concurrency") ? Number(arg("concurrency")) : undefined;

try {
  const result = await runDailyWithRetries({
    force,
    currentOverride,
    categoriesOverride: categoriesOverride as never,
    maxAttempts,
    retryBaseMs,
    concurrency,
  });
  console.log(result.skipped ? result.message : `Daily done: ${result.message}\nSlugs: ${result.slugs.join(", ")}`);
} catch (error) {
  logJob("error", `Daily CLI failed: ${(error as Error).message}`);
  console.error("Daily job failed:", (error as Error).message);
  process.exitCode = 1;
}
