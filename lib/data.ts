import { calcBreedDate, calcCalvingDate, nowISO } from "@/lib/utils";
import { getFarmContext } from "@/lib/supabase/farm";
import type {
  AuditHistoryRecord,
  BreedingRecord,
  Cattle,
  FarmSettings,
  FinanceRecord,
  HealthRecord,
  PaginatedResult,
  PdfExportRecord,
} from "@/types";
import { v4 as uuidv4 } from "uuid";

const defaultSettings: FarmSettings = {
  farmName: "",
  ownerName: "",
  address: "",
  phone: "",
  email: "",
  website: "",
};

type DbRow = Record<string, unknown>;

function text(value: unknown): string {
  return value == null ? "" : String(value);
}

function nullableNumber(value: string | number | undefined): number | null {
  if (value === undefined || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) throw new Error("Expected a finite numeric value.");
  return number;
}

function fromCattle(row: DbRow): Cattle {
  return {
    tagNumber: text(row.tag_number),
    nickname: text(row.nickname),
    dateOfBirth: text(row.date_of_birth),
    sireTagNumber: text(row.sire_tag_number),
    damTagNumber: text(row.dam_tag_number),
    sex: text(row.sex) as Cattle["sex"],
    breed: text(row.breed),
    birthWeight: text(row.birth_weight),
    weaningWeight: text(row.weaning_weight),
    notes: text(row.notes),
    status: text(row.status) as Cattle["status"],
    saleDate: text(row.sale_date),
    buyerName: text(row.buyer_name),
    salePrice: text(row.sale_price),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function toCattle(row: Partial<Cattle>) {
  return {
    ...(row.tagNumber !== undefined && { tag_number: row.tagNumber }),
    ...(row.nickname !== undefined && { nickname: row.nickname }),
    ...(row.dateOfBirth !== undefined && { date_of_birth: row.dateOfBirth }),
    ...(row.sireTagNumber !== undefined && { sire_tag_number: row.sireTagNumber }),
    ...(row.damTagNumber !== undefined && { dam_tag_number: row.damTagNumber }),
    ...(row.sex !== undefined && { sex: row.sex }),
    ...(row.breed !== undefined && { breed: row.breed }),
    ...(row.birthWeight !== undefined && { birth_weight: nullableNumber(row.birthWeight) }),
    ...(row.weaningWeight !== undefined && { weaning_weight: nullableNumber(row.weaningWeight) }),
    ...(row.notes !== undefined && { notes: row.notes }),
    ...(row.status !== undefined && { status: row.status }),
    ...(row.saleDate !== undefined && { sale_date: row.saleDate || null }),
    ...(row.buyerName !== undefined && { buyer_name: row.buyerName }),
    ...(row.salePrice !== undefined && { sale_price: nullableNumber(row.salePrice) }),
  };
}

function fromBreeding(row: DbRow): BreedingRecord {
  return {
    id: text(row.id),
    cowTagNumber: text(row.cow_tag_number),
    sireTagNumber: text(row.sire_tag_number),
    breedDate: text(row.breed_date),
    breedDateTo: text(row.breed_date_to),
    possibleCalvingDate: text(row.possible_calving_date),
    actualCalvingDate: text(row.actual_calving_date),
    calfTagNumber: text(row.calf_tag_number),
    notes: text(row.notes),
    status: text(row.status) as BreedingRecord["status"],
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function toBreeding(row: Partial<BreedingRecord>) {
  return {
    ...(row.id !== undefined && { id: row.id }),
    ...(row.cowTagNumber !== undefined && { cow_tag_number: row.cowTagNumber }),
    ...(row.sireTagNumber !== undefined && { sire_tag_number: row.sireTagNumber }),
    ...(row.breedDate !== undefined && { breed_date: row.breedDate }),
    ...(row.breedDateTo !== undefined && { breed_date_to: row.breedDateTo || null }),
    ...(row.possibleCalvingDate !== undefined && { possible_calving_date: row.possibleCalvingDate }),
    ...(row.actualCalvingDate !== undefined && { actual_calving_date: row.actualCalvingDate || null }),
    ...(row.calfTagNumber !== undefined && { calf_tag_number: row.calfTagNumber }),
    ...(row.notes !== undefined && { notes: row.notes }),
    ...(row.status !== undefined && { status: row.status }),
  };
}

function fromHealth(row: DbRow): HealthRecord {
  return {
    id: text(row.id),
    recordDate: text(row.record_date),
    vaccinationType: text(row.vaccination_type),
    tagNumbers: text(row.tag_numbers),
    veterinarian: text(row.veterinarian),
    cost: text(row.cost),
    notes: text(row.notes),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function toHealth(row: Partial<HealthRecord>) {
  return {
    ...(row.id !== undefined && { id: row.id }),
    ...(row.recordDate !== undefined && { record_date: row.recordDate }),
    ...(row.vaccinationType !== undefined && { vaccination_type: row.vaccinationType }),
    ...(row.tagNumbers !== undefined && { tag_numbers: row.tagNumbers }),
    ...(row.veterinarian !== undefined && { veterinarian: row.veterinarian }),
    ...(row.cost !== undefined && { cost: nullableNumber(row.cost) }),
    ...(row.notes !== undefined && { notes: row.notes }),
  };
}

function fromFinance(row: DbRow): FinanceRecord {
  return {
    id: text(row.id),
    date: text(row.date),
    dateTo: text(row.date_to),
    type: text(row.type) as FinanceRecord["type"],
    category: text(row.category),
    amount: text(row.amount),
    description: text(row.description),
    notes: text(row.notes),
    relatedTagNumber: text(row.related_tag_number),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function toFinance(row: Partial<FinanceRecord>) {
  return {
    ...(row.id !== undefined && { id: row.id }),
    ...(row.date !== undefined && { date: row.date }),
    ...(row.dateTo !== undefined && { date_to: row.dateTo || null }),
    ...(row.type !== undefined && { type: row.type }),
    ...(row.category !== undefined && { category: row.category }),
    ...(row.amount !== undefined && { amount: nullableNumber(row.amount) }),
    ...(row.description !== undefined && { description: row.description }),
    ...(row.notes !== undefined && { notes: row.notes }),
    ...(row.relatedTagNumber !== undefined && { related_tag_number: row.relatedTagNumber }),
  };
}

function fromPdfExport(row: DbRow): PdfExportRecord {
  return {
    id: text(row.id),
    certificateId: text(row.id),
    tagNumber: text(row.tag_number),
    generatedAt: text(row.generated_at),
    ownerName: text(row.owner_name),
    notes: text(row.notes),
    sampleCopy: row.sample_copy === true,
    generationType: "download",
  };
}

// ─── CATTLE ────────────────────────────────────────────────────────────────

export async function getAllCattle(): Promise<Cattle[]> {
  const { supabase, farm } = await getFarmContext();
  const { data, error } = await supabase.from("cattle").select("*").eq("farm_id", farm.id).is("deleted_at", null).order("tag_number");
  if (error) throw new Error(`Could not load cattle records: ${error.message}`);
  return (data ?? []).map((row) => fromCattle(row));
}

export interface CattleQuery {
  page: number;
  pageSize: number;
  search: string;
  status: Cattle["status"] | "all";
  sex: Cattle["sex"] | "all";
  breed: string;
  sortKey: "tagNumber" | "dateOfBirth" | "sex" | "breed" | "status";
  sortDir: "asc" | "desc";
}

export async function getPaginatedCattle(query: CattleQuery): Promise<PaginatedResult<Cattle> & { breeds: string[] }> {
  const { supabase, farm } = await getFarmContext();
  const page = Math.max(1, query.page);
  const pageSize = Math.min(100, Math.max(1, query.pageSize));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let request = supabase
    .from("cattle")
    .select("*", { count: "exact" })
    .eq("farm_id", farm.id)
    .is("deleted_at", null);

  if (query.status !== "all") request = request.eq("status", query.status);
  if (query.sex !== "all") request = request.eq("sex", query.sex);
  if (query.breed !== "all") request = request.eq("breed", query.breed);

  if (query.search) {
    const search = query.search.trim().replace(/[,]/g, " ").replace(/[()%]/g, "\\$&");
    request = request.or([
      `tag_number.ilike.%${search}%`,
      `nickname.ilike.%${search}%`,
      `breed.ilike.%${search}%`,
      `sire_tag_number.ilike.%${search}%`,
      `dam_tag_number.ilike.%${search}%`,
    ].join(","));
  }

  const columnBySortKey = {
    tagNumber: "tag_number",
    dateOfBirth: "date_of_birth",
    sex: "sex",
    breed: "breed",
    status: "status",
  };

  const { data, count, error } = await request
    .order(columnBySortKey[query.sortKey], { ascending: query.sortDir === "asc" })
    .range(from, to);

  if (error) throw new Error(`Could not load paginated cattle: ${error.message}`);

  const { data: breedRows, error: breedError } = await supabase
    .from("cattle")
    .select("breed")
    .eq("farm_id", farm.id)
    .is("deleted_at", null);
  if (breedError) throw new Error(`Could not load cattle breeds: ${breedError.message}`);

  return {
    items: (data ?? []).map((row) => fromCattle(row)),
    page,
    pageSize,
    total: count ?? 0,
    breeds: Array.from(new Set((breedRows ?? []).map((row) => text(row.breed)).filter(Boolean))).sort(),
  };
}

export async function getActiveCattle(): Promise<Cattle[]> {
  return (await getAllCattle()).filter((cattle) => cattle.status === "active");
}

export async function getCattleByTag(tagNumber: string): Promise<Cattle | undefined> {
  const { supabase, farm } = await getFarmContext();
  const { data, error } = await supabase.from("cattle").select("*")
    .eq("farm_id", farm.id).eq("tag_number", tagNumber).is("deleted_at", null).maybeSingle();
  if (error) throw new Error(`Could not load cattle record: ${error.message}`);
  return data ? fromCattle(data) : undefined;
}

export async function createCattle(data: Omit<Cattle, "createdAt" | "updatedAt">): Promise<Cattle> {
  const { supabase } = await getFarmContext();
  const { data: row, error } = await supabase.rpc("create_cattle_with_optional_breeding", {
    payload: {
      tagNumber: data.tagNumber,
      nickname: data.nickname,
      dateOfBirth: data.dateOfBirth,
      sireTagNumber: data.sireTagNumber,
      damTagNumber: data.damTagNumber,
      sex: data.sex,
      breed: data.breed,
      birthWeight: data.birthWeight,
      weaningWeight: data.weaningWeight,
      status: data.status,
      saleDate: data.saleDate,
      buyerName: data.buyerName,
      salePrice: data.salePrice,
      notes: data.notes,
    },
  }).single();
  if (error) throw new Error(`Could not create cattle record: ${error.message}`);
  return fromCattle(row as DbRow);
}

export async function updateCattle(tagNumber: string, data: Partial<Cattle>): Promise<Cattle | null> {
  const { supabase, farm } = await getFarmContext();
  const { data: row, error } = await supabase.from("cattle").update(toCattle(data))
    .eq("farm_id", farm.id).eq("tag_number", tagNumber).is("deleted_at", null).select("*").maybeSingle();
  if (error) throw new Error(`Could not update cattle record: ${error.message}`);
  return row ? fromCattle(row) : null;
}

export async function softDeleteCattle(tagNumber: string): Promise<boolean> {
  const { supabase } = await getFarmContext();
  const { data, error } = await supabase.rpc("soft_delete_cattle", { target_tag: tagNumber });
  if (error) throw new Error(`Could not archive cattle record: ${error.message}`);
  return data === true;
}

export async function restoreCattle(tagNumber: string): Promise<boolean> {
  const { supabase } = await getFarmContext();
  const { data, error } = await supabase.rpc("restore_cattle", { target_tag: tagNumber });
  if (error) throw new Error(`Could not restore cattle record: ${error.message}`);
  return data === true;
}

// ─── BREEDING ──────────────────────────────────────────────────────────────

export interface BreedingQuery {
  page: number;
  pageSize: number;
  search: string;
  status: BreedingRecord["status"] | "all";
  sortKey: "breedDate" | "possibleCalvingDate" | "status";
  sortDir: "asc" | "desc";
}

export async function getPaginatedBreeding(query: BreedingQuery): Promise<PaginatedResult<BreedingRecord>> {
  const { supabase, farm } = await getFarmContext();
  const page = Math.max(1, query.page);
  const pageSize = Math.min(100, Math.max(1, query.pageSize));
  let request = supabase.from("breeding").select("*", { count: "exact" })
    .eq("farm_id", farm.id).is("deleted_at", null);
  if (query.status !== "all") request = request.eq("status", query.status);
  if (query.search) {
    const search = query.search.trim().replace(/[,]/g, " ");
    request = request.or([
      `cow_tag_number.ilike.%${search}%`,
      `sire_tag_number.ilike.%${search}%`,
      `calf_tag_number.ilike.%${search}%`,
      `notes.ilike.%${search}%`,
    ].join(","));
  }
  const sortColumn = query.sortKey === "breedDate" ? "breed_date"
    : query.sortKey === "possibleCalvingDate" ? "possible_calving_date" : "status";
  const { data, count, error } = await request
    .order(sortColumn, { ascending: query.sortDir === "asc" })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw new Error(`Could not load paginated breeding records: ${error.message}`);
  return { items: (data ?? []).map((row) => fromBreeding(row)), page, pageSize, total: count ?? 0 };
}

export async function getAllBreeding(): Promise<BreedingRecord[]> {
  const { supabase, farm } = await getFarmContext();
  const { data, error } = await supabase.from("breeding").select("*")
    .eq("farm_id", farm.id).is("deleted_at", null).order("breed_date", { ascending: false });
  if (error) throw new Error(`Could not load breeding records: ${error.message}`);
  return (data ?? []).map((row) => fromBreeding(row));
}

export async function getBreedingById(id: string): Promise<BreedingRecord | undefined> {
  return (await getAllBreeding()).find((record) => record.id === id);
}

export async function getBreedingByCow(cowTagNumber: string): Promise<BreedingRecord[]> {
  return (await getAllBreeding()).filter((record) => record.cowTagNumber === cowTagNumber);
}

export async function createBreeding(
  data: Omit<BreedingRecord, "id" | "possibleCalvingDate" | "createdAt" | "updatedAt">,
): Promise<BreedingRecord> {
  const { supabase, farm } = await getFarmContext();
  const payload = {
    ...toBreeding({
      ...data,
      id: uuidv4(),
      possibleCalvingDate: data.actualCalvingDate || calcCalvingDate(data.breedDate),
      breedDate: data.actualCalvingDate ? calcBreedDate(data.actualCalvingDate) : data.breedDate,
    }),
    farm_id: farm.id,
  };
  const { data: row, error } = await supabase.from("breeding").insert(payload).select("*").single();
  if (error) throw new Error(`Could not create breeding record: ${error.message}`);
  return fromBreeding(row);
}

export async function updateBreeding(id: string, data: Partial<BreedingRecord>): Promise<BreedingRecord | null> {
  const existing = await getBreedingById(id);
  if (!existing) return null;
  const updated = { ...existing, ...data, updatedAt: nowISO() };
  if (data.breedDate && data.breedDate !== existing.breedDate) {
    updated.possibleCalvingDate = calcCalvingDate(data.breedDate);
  }
  if (data.actualCalvingDate !== undefined && data.actualCalvingDate !== existing.actualCalvingDate) {
    if (data.actualCalvingDate) {
      updated.breedDate = calcBreedDate(data.actualCalvingDate);
      updated.possibleCalvingDate = data.actualCalvingDate;
    } else {
      updated.actualCalvingDate = "";
      updated.possibleCalvingDate = calcCalvingDate(updated.breedDate);
      if (updated.status === "calved") updated.status = "pending";
    }
  }
  const { supabase, farm } = await getFarmContext();
  const { data: row, error } = await supabase.from("breeding").update(toBreeding(updated))
    .eq("farm_id", farm.id).eq("id", id).is("deleted_at", null).select("*").maybeSingle();
  if (error) throw new Error(`Could not update breeding record: ${error.message}`);
  return row ? fromBreeding(row) : null;
}

export async function restoreBreeding(id: string): Promise<boolean> {
  const { supabase } = await getFarmContext();
  const { data, error } = await supabase.rpc("restore_record", { target_table: "breeding", target_id: id });
  if (error) throw new Error(`Could not restore breeding record: ${error.message}`);
  return data === true;
}

export async function deleteBreeding(id: string): Promise<boolean> {
  const { supabase } = await getFarmContext();
  const { data, error } = await supabase.rpc("soft_delete_record", { target_table: "breeding", target_id: id });
  if (error) throw new Error(`Could not delete breeding record: ${error.message}`);
  return data === true;
}

export async function autoCreateBreedingForCalf(calf: Cattle): Promise<void> {
  if (!calf.damTagNumber) return;
  await createBreeding({
    cowTagNumber: calf.damTagNumber,
    sireTagNumber: calf.sireTagNumber || "",
    breedDate: calcBreedDate(calf.dateOfBirth),
    actualCalvingDate: calf.dateOfBirth,
    calfTagNumber: calf.tagNumber,
    notes: `Auto-created from calf ${calf.tagNumber}`,
    status: "calved",
  });
}

// ─── HEALTH ────────────────────────────────────────────────────────────────

export interface HealthQuery {
  page: number;
  pageSize: number;
  search: string;
  sortKey: "recordDate" | "vaccinationType" | "cost";
  sortDir: "asc" | "desc";
}

export async function getPaginatedHealth(query: HealthQuery): Promise<PaginatedResult<HealthRecord>> {
  const { supabase, farm } = await getFarmContext();
  const page = Math.max(1, query.page);
  const pageSize = Math.min(100, Math.max(1, query.pageSize));
  let request = supabase.from("health").select("*", { count: "exact" })
    .eq("farm_id", farm.id).is("deleted_at", null);
  if (query.search) {
    const search = query.search.trim().replace(/[,]/g, " ");
    request = request.or([
      `vaccination_type.ilike.%${search}%`,
      `tag_numbers.ilike.%${search}%`,
      `veterinarian.ilike.%${search}%`,
      `notes.ilike.%${search}%`,
    ].join(","));
  }
  const sortColumn = query.sortKey === "recordDate" ? "record_date"
    : query.sortKey === "vaccinationType" ? "vaccination_type" : "cost";
  const { data, count, error } = await request
    .order(sortColumn, { ascending: query.sortDir === "asc" })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw new Error(`Could not load paginated health records: ${error.message}`);
  return { items: (data ?? []).map((row) => fromHealth(row)), page, pageSize, total: count ?? 0 };
}

export async function getAllHealth(): Promise<HealthRecord[]> {
  const { supabase, farm } = await getFarmContext();
  const { data, error } = await supabase.from("health").select("*")
    .eq("farm_id", farm.id).is("deleted_at", null).order("record_date", { ascending: false });
  if (error) throw new Error(`Could not load health records: ${error.message}`);
  return (data ?? []).map((row) => fromHealth(row));
}

export async function getHealthById(id: string): Promise<HealthRecord | undefined> {
  return (await getAllHealth()).find((record) => record.id === id);
}

export async function createHealth(data: Omit<HealthRecord, "id" | "createdAt" | "updatedAt">): Promise<HealthRecord> {
  const { supabase } = await getFarmContext();
  const { data: row, error } = await supabase.rpc("create_health_with_optional_finance", {
    payload: {
      recordDate: data.recordDate,
      vaccinationType: data.vaccinationType,
      tagNumbers: data.tagNumbers,
      veterinarian: data.veterinarian,
      cost: data.cost,
      notes: data.notes,
    },
  }).single();
  if (error) throw new Error(`Could not create health record: ${error.message}`);
  return fromHealth(row as DbRow);
}

export async function updateHealth(id: string, data: Partial<HealthRecord>): Promise<HealthRecord | null> {
  const { supabase, farm } = await getFarmContext();
  const { data: row, error } = await supabase.from("health").update(toHealth(data))
    .eq("farm_id", farm.id).eq("id", id).is("deleted_at", null).select("*").maybeSingle();
  if (error) throw new Error(`Could not update health record: ${error.message}`);
  return row ? fromHealth(row) : null;
}

export async function restoreHealth(id: string): Promise<boolean> {
  const { supabase } = await getFarmContext();
  const { data, error } = await supabase.rpc("restore_record", { target_table: "health", target_id: id });
  if (error) throw new Error(`Could not restore health record: ${error.message}`);
  return data === true;
}

export async function deleteHealth(id: string): Promise<boolean> {
  const { supabase } = await getFarmContext();
  const { data, error } = await supabase.rpc("soft_delete_record", { target_table: "health", target_id: id });
  if (error) throw new Error(`Could not delete health record: ${error.message}`);
  return data === true;
}

// ─── FINANCES ──────────────────────────────────────────────────────────────

export interface FinanceQuery {
  page: number;
  pageSize: number;
  search: string;
  year: string;
  category: string;
  sortKey: "date" | "type" | "category" | "amount";
  sortDir: "asc" | "desc";
}

export async function getPaginatedFinances(query: FinanceQuery): Promise<PaginatedResult<FinanceRecord>> {
  const { supabase, farm } = await getFarmContext();
  const page = Math.max(1, query.page);
  const pageSize = Math.min(100, Math.max(1, query.pageSize));
  let request = supabase.from("finances").select("*", { count: "exact" })
    .eq("farm_id", farm.id).is("deleted_at", null);
  if (query.year !== "all") {
    request = request.gte("date", `${query.year}-01-01`).lte("date", `${query.year}-12-31`);
  }
  if (query.category !== "all") request = request.eq("category", query.category);
  if (query.search) {
    const search = query.search.trim().replace(/[,]/g, " ");
    request = request.or([
      `category.ilike.%${search}%`,
      `description.ilike.%${search}%`,
      `notes.ilike.%${search}%`,
      `related_tag_number.ilike.%${search}%`,
    ].join(","));
  }
  const sortColumn = query.sortKey === "date" ? "date"
    : query.sortKey === "type" ? "type"
      : query.sortKey === "category" ? "category" : "amount";
  const { data, count, error } = await request
    .order(sortColumn, { ascending: query.sortDir === "asc" })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw new Error(`Could not load paginated finance records: ${error.message}`);
  return { items: (data ?? []).map((row) => fromFinance(row)), page, pageSize, total: count ?? 0 };
}

export async function getAllFinances(): Promise<FinanceRecord[]> {
  const { supabase, farm } = await getFarmContext();
  const { data, error } = await supabase.from("finances").select("*")
    .eq("farm_id", farm.id).is("deleted_at", null).order("date", { ascending: false });
  if (error) throw new Error(`Could not load finance records: ${error.message}`);
  return (data ?? []).map((row) => fromFinance(row));
}

export async function getFinanceById(id: string): Promise<FinanceRecord | undefined> {
  return (await getAllFinances()).find((record) => record.id === id);
}

export async function createFinance(data: Omit<FinanceRecord, "id" | "createdAt" | "updatedAt">): Promise<FinanceRecord> {
  const { supabase, farm } = await getFarmContext();
  const { data: row, error } = await supabase.from("finances")
    .insert({ ...toFinance({ ...data, id: uuidv4() }), farm_id: farm.id }).select("*").single();
  if (error) throw new Error(`Could not create finance record: ${error.message}`);
  return fromFinance(row);
}

export async function updateFinance(id: string, data: Partial<FinanceRecord>): Promise<FinanceRecord | null> {
  const { supabase, farm } = await getFarmContext();
  const { data: row, error } = await supabase.from("finances").update(toFinance(data))
    .eq("farm_id", farm.id).eq("id", id).is("deleted_at", null).select("*").maybeSingle();
  if (error) throw new Error(`Could not update finance record: ${error.message}`);
  return row ? fromFinance(row) : null;
}

export async function restoreFinance(id: string): Promise<boolean> {
  const { supabase } = await getFarmContext();
  const { data, error } = await supabase.rpc("restore_record", { target_table: "finances", target_id: id });
  if (error) throw new Error(`Could not restore finance record: ${error.message}`);
  return data === true;
}

export async function deleteFinance(id: string): Promise<boolean> {
  const { supabase } = await getFarmContext();
  const { data, error } = await supabase.rpc("soft_delete_record", { target_table: "finances", target_id: id });
  if (error) throw new Error(`Could not delete finance record: ${error.message}`);
  return data === true;
}

// ─── SETTINGS ──────────────────────────────────────────────────────────────

export async function getSettings(): Promise<FarmSettings> {
  const { supabase, farm } = await getFarmContext();
  const { data, error } = await supabase.from("farm_settings").select("*")
    .eq("farm_id", farm.id).maybeSingle();
  if (error) throw new Error(`Could not load farm settings: ${error.message}`);
  return {
    ...defaultSettings,
    farmName: farm.name,
    ownerName: text(data?.owner_name),
    address: text(data?.address),
    phone: text(data?.phone),
    email: text(data?.email),
    website: text(data?.website),
  };
}

export async function saveSettings(settings: FarmSettings): Promise<FarmSettings> {
  const { supabase } = await getFarmContext();
  const { error } = await supabase.rpc("save_farm_settings", { payload: settings });
  if (error) throw new Error(`Could not save farm settings: ${error.message}`);
  return settings;
}

// ─── PDF EXPORTS ─────────────────────────────────────────────────────────────

export async function getAuditHistory(limit = 100): Promise<AuditHistoryRecord[]> {
  const { supabase, farm } = await getFarmContext();
  const { data, error } = await supabase
    .from("audit_history")
    .select("id, table_name, record_key, action, old_data, new_data, created_at")
    .eq("farm_id", farm.id)
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 500));
  if (error) throw new Error(`Could not load audit history: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: text(row.id),
    tableName: text(row.table_name) as AuditHistoryRecord["tableName"],
    recordKey: text(row.record_key),
    action: text(row.action) as AuditHistoryRecord["action"],
    oldData: (row.old_data as Record<string, unknown> | null) ?? null,
    newData: (row.new_data as Record<string, unknown> | null) ?? null,
    createdAt: text(row.created_at),
  }));
}

export async function getAllPdfExports(): Promise<PdfExportRecord[]> {
  const { supabase, farm } = await getFarmContext();
  const { data, error } = await supabase.from("pdf_exports").select("*")
    .eq("farm_id", farm.id).order("generated_at", { ascending: false });
  if (error) throw new Error(`Could not load PDF export records: ${error.message}`);
  return (data ?? []).map((row) => fromPdfExport(row));
}

export async function getPdfExportsByTag(tagNumber: string): Promise<PdfExportRecord[]> {
  return (await getAllPdfExports()).filter((record) => record.tagNumber === tagNumber);
}

export async function recordPdfExport(
  data: { id: string; tagNumber: string; generatedAt?: string; ownerName: string; notes?: string; sampleCopy?: boolean },
): Promise<PdfExportRecord> {
  const { supabase, farm } = await getFarmContext();
  const { data: row, error } = await supabase.from("pdf_exports").insert({
    farm_id: farm.id,
    id: data.id || uuidv4(),
    tag_number: data.tagNumber,
    generated_at: data.generatedAt || nowISO(),
    owner_name: data.ownerName.trim(),
    notes: data.notes?.trim() || "",
    sample_copy: data.sampleCopy ?? false,
  }).select("*").single();
  if (error) throw new Error(`Could not record PDF export: ${error.message}`);
  return fromPdfExport(row);
}
