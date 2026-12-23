import { NextResponse } from "next/server";
import { getAllHealth, createHealth } from "@/lib/data";
import type { HealthRecord } from "@/types";
import { healthSchema } from "@/lib/validation";

export async function GET() {
  try {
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
    return NextResponse.json(record, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create health record" }, { status: 500 });
  }
}
