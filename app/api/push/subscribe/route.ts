import { NextRequest, NextResponse } from "next/server";
import { saveSubscription } from "@/lib/push";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.endpoint || !body?.keys?.p256dh || !body?.keys?.auth) {
      return NextResponse.json({ error: "Invalid subscription" }, { status: 400, headers: corsHeaders() });
    }
    saveSubscription({
      endpoint: body.endpoint,
      keys: { p256dh: body.keys.p256dh, auth: body.keys.auth },
      userAgent: req.headers.get("user-agent") || "",
    });
    return NextResponse.json({ ok: true }, { headers: corsHeaders() });
  } catch (error) {
    return NextResponse.json({ error: "Could not save subscription" }, { status: 500, headers: corsHeaders() });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders() });
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}