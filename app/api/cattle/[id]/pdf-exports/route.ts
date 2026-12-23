import { NextResponse } from "next/server";
import { getCattleByTag, getPdfExportsByTag, recordPdfExport } from "@/lib/data";
import { pdfExportSchema } from "@/lib/validation";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const exports = await getPdfExportsByTag(id);
    return NextResponse.json(exports);
  } catch {
    return NextResponse.json({ error: "Failed to fetch PDF export history" }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const cattle = await getCattleByTag(id);
    if (!cattle) return NextResponse.json({ error: "Not found" }, { status: 404 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must contain valid JSON." }, { status: 400 });
    }

    const parsed = pdfExportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the export details and try again." }, { status: 400 });
    }

    const record = await recordPdfExport({
      id: parsed.data.id,
      tagNumber: id,
      generatedAt: parsed.data.generatedAt,
      ownerName: parsed.data.ownerName,
      notes: parsed.data.notes,
      sampleCopy: parsed.data.sampleCopy,
    });
    return NextResponse.json(record, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to record PDF export" }, { status: 500 });
  }
}
