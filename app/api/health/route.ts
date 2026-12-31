import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { categoryCounts } from "@/lib/articles";
import { categoriesForDate, dateKeyUTC } from "@/lib/constants";
import { geminiModel, hasGeminiKey } from "@/lib/ai/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const now = new Date();
  const today = dateKeyUTC(now);
  const lastRun = db.prepare("SELECT run_date, status, detail, started_at, finished_at FROM daily_runs ORDER BY id DESC LIMIT 1").get();
  const articles = (db.prepare("SELECT COUNT(*) AS n FROM articles").get() as { n: number }).n;
  return NextResponse.json({
    ok: true,
    articles,
    byCategory: categoryCounts(),
    today,
    todayCategories: categoriesForDate(now),
    schedulerTime: process.env.DAILY_JOB_TIME || "06:00",
    schedulerEnabled: process.env.SCHEDULER_ENABLED !== "0",
    geminiConfigured: hasGeminiKey(),
    geminiModel: geminiModel(),
    lastRun,
    serverTime: now.toISOString(),
  });
}
