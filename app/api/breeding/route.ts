import { NextResponse } from "next/server";
import { getAllBreeding, createBreeding } from "@/lib/data";
import type { BreedingRecord } from "@/types";
import { breedingSchema } from "@/lib/validation";

export async function GET() {
  try {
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
    return NextResponse.json(record, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create breeding record" }, { status: 500 });
  }
}
