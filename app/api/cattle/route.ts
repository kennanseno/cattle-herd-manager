import { NextResponse } from "next/server";
import { getAllCattle, createCattle } from "@/lib/data";
import type { Cattle } from "@/types";
import { cattleSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeArchived = searchParams.get("includeArchived") === "true";
    const all = await getAllCattle();
    const cattle = includeArchived ? all : all.filter((c) => c.status !== "archived");
    return NextResponse.json(cattle);
  } catch {
    return NextResponse.json({ error: "Failed to fetch cattle" }, { status: 500 });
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

    const parsed = cattleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the cattle details and try again." }, { status: 400 });
    }

    const cattleBody = parsed.data as Omit<Cattle, "createdAt" | "updatedAt">;

    // Check tag uniqueness
    const existing = await getAllCattle();
    if (existing.some((c) => c.tagNumber === cattleBody.tagNumber)) {
      return NextResponse.json({ error: "Tag number already exists" }, { status: 409 });
    }

    const cattle = await createCattle(cattleBody);
    return NextResponse.json(cattle, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|already exists|23505/i.test(message)) {
      return NextResponse.json({ error: "Tag number already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create cattle" }, { status: 500 });
  }
}
