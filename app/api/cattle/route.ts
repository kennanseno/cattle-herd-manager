import { NextResponse } from "next/server";
import { getAllCattle, createCattle, getPaginatedCattle } from "@/lib/data";
import type { Cattle } from "@/types";
import { cattleSchema } from "@/lib/validation";
import { revalidateFarmRecords } from "@/lib/revalidate";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const paginated = searchParams.get("page") !== null ||
      searchParams.get("search") !== null ||
      searchParams.get("status") !== null;

    if (paginated) {
      const result = await getPaginatedCattle({
        page: Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
        pageSize: Number.parseInt(searchParams.get("pageSize") ?? "20", 10) || 20,
        search: searchParams.get("search") ?? "",
        status: (searchParams.get("status") ?? "all") as Cattle["status"] | "all",
        sex: (searchParams.get("sex") ?? "all") as Cattle["sex"] | "all",
        breed: searchParams.get("breed") ?? "all",
        sortKey: (searchParams.get("sort") ?? "tagNumber") as "tagNumber" | "dateOfBirth" | "sex" | "breed" | "status",
        sortDir: (searchParams.get("dir") ?? "asc") === "desc" ? "desc" : "asc",
      });
      return NextResponse.json(result);
    }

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
    revalidateFarmRecords(`/cattle/${encodeURIComponent(cattle.tagNumber)}`);
    return NextResponse.json(cattle, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|already exists|23505/i.test(message)) {
      return NextResponse.json({ error: "Tag number already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create cattle" }, { status: 500 });
  }
}
