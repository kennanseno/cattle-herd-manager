import { NextResponse } from "next/server";
import { getCattleByTag, getPdfExportsByTag, recordPdfExport } from "@/lib/data";
import { getFarmContext } from "@/lib/supabase/farm";
import { pdfExportSchema } from "@/lib/validation";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const [{ supabase, farm }, exports] = await Promise.all([
      getFarmContext(),
      getPdfExportsByTag(id),
    ]);
    const { data: shares, error } = await supabase
      .from("cattle_pdf_shares")
      .select("id, certificate_id, owner_name, notes, sample_copy, expires_at, revoked_at, created_at")
      .eq("farm_id", farm.id)
      .eq("cattle_tag_number", id)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const shareCertificateIds = new Set((shares ?? []).map((share) => share.certificate_id));
    const downloadHistory = exports
      .filter((record) => !shareCertificateIds.has(record.certificateId));
    const now = Date.now();
    const shareHistory = (shares ?? []).map((share) => {
      const shareStatus = share.revoked_at
        ? "revoked"
        : Date.parse(share.expires_at) <= now
          ? "expired"
          : "active";

      return {
        id: share.id,
        certificateId: share.certificate_id,
        tagNumber: id,
        generatedAt: share.created_at,
        ownerName: share.owner_name,
        notes: share.notes,
        sampleCopy: share.sample_copy,
        generationType: "share_link" as const,
        shareExpiresAt: share.expires_at,
        shareRevokedAt: share.revoked_at,
        shareStatus,
      };
    });

    return NextResponse.json(
      [...downloadHistory, ...shareHistory].sort(
        (a, b) => Date.parse(b.generatedAt) - Date.parse(a.generatedAt),
      ),
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch certificate history." },
      { status: 500 },
    );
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
