import { NextResponse } from "next/server";
import { getHealthById, updateHealth, deleteHealth, restoreHealth } from "@/lib/data";
import type { HealthRecord } from "@/types";
import { healthUpdateSchema } from "@/lib/validation";
import { revalidateFarmRecords } from "@/lib/revalidate";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const record = await getHealthById(id);
    if (!record) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(record);
  } catch {
    return NextResponse.json({ error: "Failed to fetch record" }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must contain valid JSON." }, { status: 400 });
    }
    const parsed = healthUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the health record details and try again." }, { status: 400 });
    }
    const updated = await updateHealth(id, parsed.data as Partial<HealthRecord>);
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
    revalidateFarmRecords();
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to update record" }, { status: 500 });
  }
}

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const success = await restoreHealth(id);
    if (!success) return NextResponse.json({ error: "Not found or already active" }, { status: 404 });
    revalidateFarmRecords();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to restore record" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const success = await deleteHealth(id);
    if (!success) return NextResponse.json({ error: "Not found" }, { status: 404 });
    revalidateFarmRecords();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete record" }, { status: 500 });
  }
}
