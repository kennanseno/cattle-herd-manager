export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface PaginatedResult<T> extends PaginationMeta {
  items: T[];
}

export type CattleStatus = 'active' | 'sold' | 'deceased' | 'archived';
export type CattleSex = 'male' | 'female';

export interface Cattle {
  tagNumber: string;
  nickname: string;
  dateOfBirth: string; // ISO date string YYYY-MM-DD
  sireTagNumber: string;
  damTagNumber: string;
  sex: CattleSex;
  breed: string;
  birthWeight: string;
  weaningWeight: string;
  notes?: string; // ad-hoc free-text notes
  status: CattleStatus;
  saleDate?: string;
  buyerName?: string;
  salePrice?: string;
  createdAt: string;
  updatedAt: string;
}

export type BreedingStatus = 'pending' | 'calved' | 'failed';

export interface BreedingRecord {
  id: string;
  cowTagNumber: string;
  sireTagNumber: string;
  breedDate: string;
  breedDateTo?: string; // set when an exact breed date is unknown; breedDate becomes the "from" date
  possibleCalvingDate: string;
  actualCalvingDate: string;
  calfTagNumber: string;
  notes: string;
  status: BreedingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface HealthRecord {
  id: string;
  recordDate: string;
  vaccinationType: string;
  tagNumbers: string; // comma-separated or "all"
  veterinarian: string;
  cost: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type FinanceType = 'income' | 'expense';

export interface FinanceRecord {
  id: string;
  date: string;
  dateTo?: string;
  type: FinanceType;
  category: string;
  amount: string;
  description: string;
  notes: string;
  relatedTagNumber: string;
  createdAt: string;
  updatedAt: string;
}

export interface FarmSettings {
  farmName: string;
  ownerName: string;
  address: string;
  phone: string;
  email: string;
  website: string;
}

export interface AuditHistoryRecord {
  id: string;
  tableName: "cattle" | "breeding" | "health" | "finances";
  recordKey: string;
  action: "insert" | "update" | "delete";
  oldData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
  createdAt: string;
}

export interface CattlePDFShare {
  id: string;
  certificateId: string;
  token: string;
  url: string;
  ownerName: string;
  expiresAt: string;
  revokedAt: string;
  createdAt: string;
}

export interface PdfExportRecord {
  id: string; // Unique history record identifier
  certificateId: string; // UUID printed on the certificate
  tagNumber: string; // cattle the certificate was generated for
  generatedAt: string; // ISO timestamp of when the PDF was generated
  ownerName: string; // new owner named for the certificate
  notes: string; // optional context for why the PDF was exported
  sampleCopy?: boolean; // whether the exported PDF has a SAMPLE COPY watermark
  generationType: "download" | "share_link";
  shareExpiresAt?: string | null;
  shareRevokedAt?: string | null;
  shareStatus?: "active" | "expired" | "revoked";
}
