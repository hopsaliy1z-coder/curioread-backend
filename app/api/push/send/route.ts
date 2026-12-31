import { NextRequest, NextResponse } from "next/server";
import { sendPushToAll } from "@/lib/push";

export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }
  try {
    const body = await req.json().catch(() => ({}));
    const title = String(body.title || "CurioRead");
    const text = String(body.body || "A new story is ready for you.");
    const url = String(body.url || "/");
    const result = await sendPushToAll({ title, body: text, url });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: "Could not send push" }, { status: 500 });
  }
}