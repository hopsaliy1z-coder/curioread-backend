import { NextResponse } from "next/server";
import { getHomeData } from "@/lib/home";
import { getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  const data = getHomeData(user?.id ?? null, user?.favoriteCategories ?? []);
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
