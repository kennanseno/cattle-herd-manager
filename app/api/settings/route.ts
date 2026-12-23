import { NextResponse } from "next/server";
import { getSettings, saveSettings } from "@/lib/data";
import type { FarmSettings } from "@/types";
import { settingsSchema } from "@/lib/validation";
import { revalidateFarmRecords } from "@/lib/revalidate";

export async function GET() {
  try {
    return NextResponse.json(await getSettings());
  } catch {
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must contain valid JSON." }, { status: 400 });
    }
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the settings and try again." }, { status: 400 });
    }
    const saved = await saveSettings(parsed.data as FarmSettings);
    revalidateFarmRecords("/settings");
    return NextResponse.json(saved);
  } catch {
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
