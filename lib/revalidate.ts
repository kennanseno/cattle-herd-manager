import { revalidatePath } from "next/cache";

const RECORD_PATHS = [
  "/dashboard",
  "/cattle",
  "/breeding",
  "/health",
  "/finances",
  "/settings",
];

export function revalidateFarmRecords(detailPath?: string) {
  for (const path of RECORD_PATHS) revalidatePath(path);
  if (detailPath) revalidatePath(detailPath);
}
