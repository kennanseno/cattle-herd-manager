import { NextResponse } from "next/server";
import { getAllHealth, createHealth, getPaginatedHealth } from "@/lib/data";
import type { HealthRecord } from "@/types";
import { healthSchema } from "@/lib/validation";
import { revalidateFarmRecords } from "@/lib/revalidate";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    if (searchParams.get("page") !== null || searchParams.get("search") !== null) {
      return NextResponse.json(await getPaginatedHealth({
        page: Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
        pageSize: Number.parseInt(searchParams.get("pageSize") ?? "20", 10) || 20,
        search: searchParams.get("search") ?? "",
        sortKey: (searchParams.get("sort") ?? "recordDate") as "recordDate" | "vaccinationType" | "cost",
        sortDir: searchParams.get("dir") === "asc" ? "asc" : "desc",
      }));
    }
    return NextResponse.json(await getAllHealth());
  } catch {
    return NextResponse.json({ error: "Failed to fetch health records" }, { status: 500 });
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
    const parsed = healthSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the health record details and try again." }, { status: 400 });
    }
    const parsedBody = parsed.data as Omit<HealthRecord, "id" | "createdAt" | "updatedAt">;
    const record = await createHealth(parsedBody);
    revalidateFarmRecords();
    return NextResponse.json(record, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create health record" }, { status: 500 });
  }
}
