import { NextResponse } from "next/server";
import { getCattleByTag, updateCattle, softDeleteCattle, restoreCattle } from "@/lib/data";
import type { Cattle } from "@/types";
import { cattleUpdateSchema } from "@/lib/validation";
import { revalidateFarmRecords } from "@/lib/revalidate";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const cattle = await getCattleByTag(id);
    if (!cattle) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(cattle);
  } catch {
    return NextResponse.json({ error: "Failed to fetch cattle" }, { status: 500 });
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

    const parsed = cattleUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the cattle details and try again." }, { status: 400 });
    }

    if (parsed.data.tagNumber !== undefined && parsed.data.tagNumber !== id) {
      return NextResponse.json({ error: "Cattle tag numbers cannot be renamed." }, { status: 400 });
    }

    const updated = await updateCattle(id, parsed.data as Partial<Cattle>);
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
    revalidateFarmRecords(`/cattle/${encodeURIComponent(updated.tagNumber)}`);
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to update cattle" }, { status: 500 });
  }
}

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const success = await restoreCattle(id);
    if (!success) return NextResponse.json({ error: "Not found or already active" }, { status: 404 });
    revalidateFarmRecords(`/cattle/${encodeURIComponent(id)}`);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to restore cattle" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const success = await softDeleteCattle(id);
    if (!success) return NextResponse.json({ error: "Not found" }, { status: 404 });
    revalidateFarmRecords(`/cattle/${encodeURIComponent(id)}`);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete cattle" }, { status: 500 });
  }
}
