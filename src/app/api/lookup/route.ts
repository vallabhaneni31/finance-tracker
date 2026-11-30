import { NextResponse } from "next/server";
import { searchFunds, searchStocks } from "@/lib/prices";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

// GET /api/lookup?type=stock|mf&q=... -> matching stocks/ETFs or mutual fund schemes.
export async function GET(req: Request) {
  if (!(await currentUserId())) return unauthorized();
  const u = new URL(req.url), q = (u.searchParams.get("q") || "").trim().slice(0, 60), type = u.searchParams.get("type");
  if (q.length < 2) return NextResponse.json({ results: [] });
  try {
    return NextResponse.json({ results: type === "mf" ? await searchFunds(q) : await searchStocks(q) });
  } catch {
    return bad("Price source is not responding. Try again in a minute.", 502);
  }
}
