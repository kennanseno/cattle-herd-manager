import { getAllCattle, getPaginatedBreeding, type BreedingQuery } from "@/lib/data"
import { BreedingTable } from "@/components/breeding/BreedingTable"
import { HeartPulse } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function BreedingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const value = (key: string) => Array.isArray(params[key]) ? params[key][0] : params[key]
  const statusValue = value("status") ?? "all"
  const status = (["pending", "calved", "failed", "all"].includes(statusValue) ? statusValue : "all") as BreedingQuery["status"]
  const sortValue = value("sort") ?? "breedDate"
  const sortKey = (["breedDate", "possibleCalvingDate", "status"].includes(sortValue) ? sortValue : "breedDate") as BreedingQuery["sortKey"]
  const dirValue = value("dir") ?? "desc"
  const [result, allCattle] = await Promise.all([
    getPaginatedBreeding({
      page: Math.max(1, Number.parseInt(value("page") ?? "1", 10) || 1),
      pageSize: 20,
      search: value("search") ?? "",
      status,
      sortKey,
      sortDir: dirValue === "asc" ? "asc" : "desc",
    }),
    getAllCattle(),
  ])

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <HeartPulse className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold">Breeding Records</h1>
        </div>
        <p className="text-muted-foreground">Track breeding events and expected calving dates (283-day gestation).</p>
      </div>
      <BreedingTable
        records={result.items}
        allCattle={allCattle}
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        initialSearch={value("search") ?? ""}
        initialStatus={status}
        initialSortKey={sortKey}
        initialSortDir={dirValue === "asc" ? "asc" : "desc"}
      />
    </div>
  )
}
