import { NextResponse } from "next/server";
import { getAuditHistory } from "@/lib/data";

export async function GET(request: Request) {
  try {
    const limit = Number(new URL(request.url).searchParams.get("limit") ?? "100");
    return NextResponse.json(await getAuditHistory(limit));
  } catch {
    return NextResponse.json({ error: "Failed to fetch audit history" }, { status: 500 });
  }
}
