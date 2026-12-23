import { NextResponse } from "next/server";
import { getBreedingById, updateBreeding, deleteBreeding, restoreBreeding } from "@/lib/data";
import type { BreedingRecord } from "@/types";
import { breedingUpdateSchema } from "@/lib/validation";
import { revalidateFarmRecords } from "@/lib/revalidate";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const record = await getBreedingById(id);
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
    const parsed = breedingUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the breeding details and try again." }, { status: 400 });
    }
    const updated = await updateBreeding(id, parsed.data as Partial<BreedingRecord>);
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
    const success = await restoreBreeding(id);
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
    const success = await deleteBreeding(id);
    if (!success) return NextResponse.json({ error: "Not found" }, { status: 404 });
    revalidateFarmRecords();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete record" }, { status: 500 });
  }
}
