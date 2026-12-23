import { NextResponse } from "next/server";
import { getAllBreeding, createBreeding, getPaginatedBreeding } from "@/lib/data";
import type { BreedingRecord } from "@/types";
import { breedingSchema } from "@/lib/validation";
import { revalidateFarmRecords } from "@/lib/revalidate";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    if (searchParams.get("page") !== null || searchParams.get("search") !== null) {
      return NextResponse.json(await getPaginatedBreeding({
        page: Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
        pageSize: Number.parseInt(searchParams.get("pageSize") ?? "20", 10) || 20,
        search: searchParams.get("search") ?? "",
        status: (searchParams.get("status") ?? "all") as "all" | BreedingRecord["status"],
        sortKey: (searchParams.get("sort") ?? "breedDate") as "breedDate" | "possibleCalvingDate" | "status",
        sortDir: searchParams.get("dir") === "asc" ? "asc" : "desc",
      }));
    }
    return NextResponse.json(await getAllBreeding());
  } catch {
    return NextResponse.json({ error: "Failed to fetch breeding records" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must contain valid JSON." }, { status: 400 });
    }
    const parsed = breedingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the breeding details and try again." }, { status: 400 });
    }
    const record = await createBreeding(parsed.data as Omit<BreedingRecord, "id" | "possibleCalvingDate" | "createdAt" | "updatedAt">);
    revalidateFarmRecords();
    return NextResponse.json(record, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create breeding record" }, { status: 500 });
  }
}
