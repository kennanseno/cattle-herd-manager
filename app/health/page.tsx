import { getAllCattle, getPaginatedHealth, type HealthQuery } from "@/lib/data"
import { HealthTable } from "@/components/health/HealthTable"
import { Stethoscope } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function HealthPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const value = (key: string) => Array.isArray(params[key]) ? params[key][0] : params[key]
  const sortValue = value("sort") ?? "recordDate"
  const sortKey = (["recordDate", "vaccinationType", "cost"].includes(sortValue) ? sortValue : "recordDate") as HealthQuery["sortKey"]
  const dirValue = value("dir") ?? "desc"
  const [result, allCattle] = await Promise.all([
    getPaginatedHealth({
      page: Math.max(1, Number.parseInt(value("page") ?? "1", 10) || 1),
      pageSize: 20,
      search: value("search") ?? "",
      sortKey,
      sortDir: dirValue === "asc" ? "asc" : "desc",
    }),
    getAllCattle(),
  ])

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Stethoscope className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold">Health Records</h1>
        </div>
        <p className="text-muted-foreground">Track vaccinations, treatments, and veterinary visits.</p>
      </div>
      <HealthTable
        records={result.items}
        allCattle={allCattle}
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        initialSearch={value("search") ?? ""}
        initialSortKey={sortKey}
        initialSortDir={dirValue === "asc" ? "asc" : "desc"}
      />
    </div>
  )
}
