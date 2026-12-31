import { NextRequest, NextResponse } from "next/server";
import { removeSubscription } from "@/lib/push";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.endpoint) {
      return NextResponse.json({ error: "Missing endpoint" }, { status: 400, headers: corsHeaders() });
    }
    removeSubscription(body.endpoint);
    return NextResponse.json({ ok: true }, { headers: corsHeaders() });
  } catch (error) {
    return NextResponse.json({ error: "Could not remove subscription" }, { status: 500, headers: corsHeaders() });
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