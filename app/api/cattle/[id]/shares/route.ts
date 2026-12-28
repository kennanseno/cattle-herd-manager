import { NextResponse } from "next/server";
import { z } from "zod";
import { getFarmContext } from "@/lib/supabase/farm";
import { getCattleByTag, getAllCattle, getSettings } from "@/lib/data";

const createShareSchema = z.object({
  ownerName: z.string().trim().min(1),
  notes: z.string().trim().optional().default(""),
  sampleCopy: z.boolean().optional().default(false),
  expiresAt: z.string().datetime({ offset: true }),
});

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase, farm } = await getFarmContext();
    const { data, error } = await supabase
      .from("cattle_pdf_shares")
      .select("id, certificate_id, token, owner_name, notes, sample_copy, expires_at, revoked_at, created_at")
      .eq("farm_id", farm.id)
      .eq("cattle_tag_number", id)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data ?? []);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load cattle PDF shares." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase, farm } = await getFarmContext();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must contain valid JSON." }, { status: 400 });
    }

    const parsed = createShareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid share details." },
        { status: 400 },
      );
    }

    const cattle = await getCattleByTag(id);
    if (!cattle) {
      return NextResponse.json({ error: "Cattle not found." }, { status: 404 });
    }

    const expiresAt = new Date(parsed.data.expiresAt);
    if (expiresAt <= new Date()) {
      return NextResponse.json({ error: "Link expiry must be in the future." }, { status: 400 });
    }

    const { data: cattleRow, error: cattleError } = await supabase
      .from("cattle")
      .select("certificate_id")
      .eq("farm_id", farm.id)
      .eq("tag_number", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (cattleError) throw cattleError;

    const { data: existingShare, error: existingError } = await supabase
      .from("cattle_pdf_shares")
      .select("certificate_id")
      .eq("farm_id", farm.id)
      .eq("cattle_tag_number", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existingError) throw existingError;

    const certificateId = cattleRow?.certificate_id ?? existingShare?.certificate_id ?? crypto.randomUUID();

    if (!cattleRow?.certificate_id) {
      await supabase
        .from("cattle")
        .update({ certificate_id: certificateId })
        .eq("farm_id", farm.id)
        .eq("tag_number", id);
    }

    const allCattle = await getAllCattle();
    const settings = await getSettings();
    const shareId = crypto.randomUUID();
    const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");

    const { data: share, error: shareError } = await supabase
      .from("cattle_pdf_shares")
      .insert({
        id: shareId,
        farm_id: farm.id,
        cattle_tag_number: id,
        certificate_id: certificateId,
        token,
        owner_name: parsed.data.ownerName,
        notes: parsed.data.notes,
        sample_copy: parsed.data.sampleCopy,
        snapshot_cattle: cattle,
        snapshot_all_cattle: allCattle,
        snapshot_settings: settings,
        snapshot_at: new Date().toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .select("id, certificate_id, token, owner_name, notes, sample_copy, expires_at, revoked_at, created_at")
      .single();

    if (shareError) throw shareError;

    await supabase.from("pdf_exports").upsert({
      farm_id: farm.id,
      id: certificateId,
      tag_number: id,
      generated_at: new Date().toISOString(),
      owner_name: parsed.data.ownerName,
      notes: parsed.data.notes,
      sample_copy: parsed.data.sampleCopy,
    }, { onConflict: "farm_id,id" });

    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    return NextResponse.json({
      id: share.id,
      certificateId: share.certificate_id,
      token: share.token,
      url: new URL(`/share/${share.token}`, baseUrl).toString(),
      ownerName: share.owner_name,
      expiresAt: share.expires_at,
      revokedAt: share.revoked_at,
      createdAt: share.created_at,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create cattle PDF share." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await params;
    const token = new URL(request.url).searchParams.get("token")?.trim();
    if (!token) return NextResponse.json({ error: "Share token is required." }, { status: 400 });

    const { supabase } = await getFarmContext();
    const { data, error } = await supabase.rpc("revoke_cattle_pdf_share", { target_token: token });
    if (error) throw error;
    if (data !== true) return NextResponse.json({ error: "Share not found or already revoked." }, { status: 404 });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to revoke cattle PDF share." },
      { status: 500 },
    );
  }
}
