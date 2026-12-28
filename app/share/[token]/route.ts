import { NextResponse } from "next/server";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { renderCattlePDF } from "@/lib/cattlePdfServer";
import type { Cattle, FarmSettings } from "@/types";

export const runtime = "nodejs";

function text(value: unknown): string {
  return value == null ? "" : String(value);
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("cf-connecting-ip")?.trim()
    || forwarded
    || request.headers.get("x-real-ip")?.trim()
    || "unknown";
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  try {
    const supabase = createSupabasePublicClient();
    const { data, error } = await supabase.rpc("get_cattle_pdf_share", {
      target_token: token,
      client_ip: getClientIp(request),
    });

    if (error) {
      if (error.message.includes("rate limit")) {
        return NextResponse.json({ error: "Too many requests. Please try again later." }, {
          status: 429,
          headers: { "Retry-After": "600" },
        });
      }
      throw error;
    }

    if (!data) {
      return NextResponse.json({ error: "This share link is invalid." }, { status: 404 });
    }

    const payload = data as Record<string, unknown>;
    if (payload.status === "revoked") {
      return NextResponse.json({ error: "This share link has been revoked." }, { status: 410 });
    }
    if (payload.status === "expired") {
      return NextResponse.json({ error: "This share link has expired." }, { status: 410 });
    }
    if (payload.status !== "active") {
      return NextResponse.json({ error: "This cattle certificate is unavailable." }, { status: 404 });
    }

    const rawCattle = payload.cattle as Record<string, unknown>;
    const rawAllCattle = payload.allCattle as Record<string, unknown>[];
    const rawSettings = payload.settings as Record<string, unknown>;

    const cattle: Cattle = {
      tagNumber: text(rawCattle.tagNumber),
      nickname: text(rawCattle.nickname),
      dateOfBirth: text(rawCattle.dateOfBirth),
      sireTagNumber: text(rawCattle.sireTagNumber),
      damTagNumber: text(rawCattle.damTagNumber),
      sex: text(rawCattle.sex) as Cattle["sex"],
      breed: text(rawCattle.breed),
      birthWeight: text(rawCattle.birthWeight),
      weaningWeight: text(rawCattle.weaningWeight),
      notes: text(rawCattle.notes),
      status: text(rawCattle.status) as Cattle["status"],
      createdAt: text(rawCattle.createdAt),
      updatedAt: text(rawCattle.updatedAt),
    };

    const allCattle: Cattle[] = rawAllCattle.map((row) => ({
      tagNumber: text(row.tagNumber),
      nickname: text(row.nickname),
      dateOfBirth: text(row.dateOfBirth),
      sireTagNumber: text(row.sireTagNumber),
      damTagNumber: text(row.damTagNumber),
      sex: text(row.sex) as Cattle["sex"],
      breed: text(row.breed),
      birthWeight: text(row.birthWeight),
      weaningWeight: text(row.weaningWeight),
      notes: text(row.notes),
      status: text(row.status) as Cattle["status"],
      createdAt: text(row.createdAt),
      updatedAt: text(row.updatedAt),
    }));

    const settings: FarmSettings = {
      farmName: text(rawSettings.farmName),
      ownerName: text(rawSettings.ownerName),
      address: text(rawSettings.address),
      phone: text(rawSettings.phone),
      email: text(rawSettings.email),
      website: text(rawSettings.website),
    };

    const buffer = await renderCattlePDF({
      cattle,
      allCattle,
      settings,
      certificateId: text(payload.certificateId),
      generatedAt: text(payload.generatedAt) || new Date().toISOString(),
      ownerName: text(payload.ownerName),
      sampleCopy: payload.sampleCopy === true,
    });

    const safeTag = (cattle.tagNumber || "certificate")
      .replace(/[^A-Za-z0-9_-]/g, "-")
      .replace(/-{2,}/g, "-")
      .slice(0, 80)

    const bytes = new Uint8Array(buffer.byteLength)
    bytes.set(buffer)
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="cattle-${safeTag}-certificate.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
        "Referrer-Policy": "no-referrer",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not generate this cattle PDF." },
      { status: 500 },
    );
  }
}
