import { z } from "zod";
import { isStrictISODate } from "@/lib/dates";

const isoDate = z.string().refine(isStrictISODate, "Enter a valid date.");

const cattleBaseSchema = z.object({
  tagNumber: z.string().trim().min(1, "Tag number is required."),
  nickname: z.string().optional().default(""),
  dateOfBirth: isoDate,
  sireTagNumber: z.string().optional().default(""),
  damTagNumber: z.string().optional().default(""),
  sex: z.enum(["male", "female"]),
  breed: z.string().trim().min(1, "Breed is required."),
  birthWeight: z.union([z.string(), z.number()]).optional().default(""),
  weaningWeight: z.union([z.string(), z.number()]).optional().default(""),
  status: z.enum(["active", "sold", "deceased", "archived"]),
  saleDate: z.union([isoDate, z.literal("")]).optional().default(""),
  buyerName: z.string().trim().optional().default(""),
  salePrice: z.union([z.string(), z.number()]).optional().default(""),
  notes: z.string().optional().default(""),
});

export const cattleSchema = cattleBaseSchema.superRefine((record, ctx) => {
  if (record.status === "sold") {
    if (!record.saleDate) ctx.addIssue({ code: "custom", message: "Sale date is required for sold cattle.", path: ["saleDate"] });
    if (!record.buyerName) ctx.addIssue({ code: "custom", message: "Buyer name is required for sold cattle.", path: ["buyerName"] });
  }
  if (record.salePrice !== "" && (!Number.isFinite(Number(record.salePrice)) || Number(record.salePrice) < 0)) {
    ctx.addIssue({ code: "custom", message: "Sale price must be zero or greater.", path: ["salePrice"] });
  }
});

export const cattleUpdateSchema = cattleBaseSchema.partial().strict().superRefine((record, ctx) => {
  if (record.status === "sold") {
    if (!record.saleDate) ctx.addIssue({ code: "custom", message: "Sale date is required for sold cattle.", path: ["saleDate"] });
    if (!record.buyerName) ctx.addIssue({ code: "custom", message: "Buyer name is required for sold cattle.", path: ["buyerName"] });
  }
  if (record.salePrice !== undefined && record.salePrice !== "" && (!Number.isFinite(Number(record.salePrice)) || Number(record.salePrice) < 0)) {
    ctx.addIssue({ code: "custom", message: "Sale price must be zero or greater.", path: ["salePrice"] });
  }
});

const breedingBaseSchema = z.object({
  cowTagNumber: z.string().trim().min(1, "Cow is required."),
  sireTagNumber: z.string().optional().default(""),
  breedDate: isoDate,
  breedDateTo: z.union([isoDate, z.literal("")]).optional().default(""),
  possibleCalvingDate: isoDate.optional(),
  actualCalvingDate: z.union([isoDate, z.literal("")]).optional().default(""),
  calfTagNumber: z.string().optional().default(""),
  notes: z.string().optional().default(""),
  status: z.enum(["pending", "calved", "failed"]),
});

export const breedingSchema = breedingBaseSchema.refine(
  (record) => !record.breedDateTo || record.breedDateTo >= record.breedDate,
  { message: "End date must be on or after the start date.", path: ["breedDateTo"] },
);

export const breedingUpdateSchema = breedingBaseSchema.partial().strict().refine(
  (record) => !record.breedDateTo || !record.breedDate || record.breedDateTo >= record.breedDate,
  { message: "End date must be on or after the start date.", path: ["breedDateTo"] },
);

const healthBaseSchema = z.object({
  recordDate: isoDate,
  vaccinationType: z.string().trim().min(1, "Vaccination type is required."),
  tagNumbers: z.string().trim().min(1, "Select at least one animal."),
  veterinarian: z.string().optional().default(""),
  cost: z.union([z.string(), z.number()]).optional().default(""),
  notes: z.string().optional().default(""),
});

export const healthSchema = healthBaseSchema.superRefine((record, ctx) => {
  if (record.cost !== "" && (!Number.isFinite(Number(record.cost)) || Number(record.cost) < 0)) {
    ctx.addIssue({ code: "custom", message: "Cost must be zero or greater.", path: ["cost"] });
  }
});

export const healthUpdateSchema = healthBaseSchema.partial().strict().superRefine((record, ctx) => {
  if (record.cost !== undefined && record.cost !== "" && (!Number.isFinite(Number(record.cost)) || Number(record.cost) < 0)) {
    ctx.addIssue({ code: "custom", message: "Cost must be zero or greater.", path: ["cost"] });
  }
});

const financeBaseSchema = z.object({
  date: isoDate,
  dateTo: z.union([isoDate, z.literal("")]).optional().default(""),
  type: z.enum(["income", "expense"]),
  category: z.string().trim().min(1, "Choose a transaction category."),
  amount: z.coerce.number().finite("Enter a valid amount.").positive("Amount must be greater than zero."),
  description: z.string().trim().min(1, "Enter a transaction description."),
  notes: z.string().optional().default(""),
  relatedTagNumber: z.string().optional().default(""),
});

export const financeSchema = financeBaseSchema.refine(
  (record) => !record.dateTo || record.dateTo >= record.date,
  { message: "End date must be on or after the start date.", path: ["dateTo"] },
);

export const financeUpdateSchema = financeBaseSchema.partial().strict().refine(
  (record) => !record.dateTo || !record.date || record.dateTo >= record.date,
  { message: "End date must be on or after the start date.", path: ["dateTo"] },
);

export const settingsSchema = z.object({
  farmName: z.string().trim().min(2, "Farm name must be at least 2 characters.").max(120),
  ownerName: z.string().optional().default(""),
  address: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  email: z.string().optional().default(""),
  website: z.string().optional().default(""),
});

export const pdfExportSchema = z.object({
  id: z.string().uuid("Certificate id must be a UUID."),
  generatedAt: z.string().datetime({ offset: true }).optional(),
  ownerName: z.string().trim().min(1, "Owner name is required."),
  notes: z.string().optional().default(""),
  sampleCopy: z.boolean().optional().default(false),
});
