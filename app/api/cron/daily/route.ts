import { NextResponse } from "next/server";
import { logJob } from "@/lib/db";
import { runDailyWithRetries } from "@/lib/daily";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Optional external trigger, for hosts that pause idle servers.
 * The built-in scheduler in server.ts calls the same job at DAILY_JOB_TIME.
 * Requires CRON_SECRET as a Bearer token.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not configured. Use the built-in scheduler or set the secret." }, { status: 403 });
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const result = await runDailyWithRetries({ maxAttempts: 2 });
    return NextResponse.json(result);
  } catch (error) {
    logJob("error", `Cron endpoint failed: ${(error as Error).message}`);
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
