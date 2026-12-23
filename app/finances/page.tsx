import { getAllCattle, getAllFinances, getPaginatedFinances, type FinanceQuery } from "@/lib/data"
import { FinanceTable } from "@/components/finances/FinanceTable"
import { DollarSign } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function FinancesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const value = (key: string) => Array.isArray(params[key]) ? params[key][0] : params[key]
  const sortValue = value("sort") ?? "date"
  const sortKey = (["date", "type", "category", "amount"].includes(sortValue) ? sortValue : "date") as FinanceQuery["sortKey"]
  const dirValue = value("dir") ?? "desc"
  const [result, allCattle, allFinances] = await Promise.all([
    getPaginatedFinances({
      page: Math.max(1, Number.parseInt(value("page") ?? "1", 10) || 1),
      pageSize: 20,
      search: value("search") ?? "",
      year: value("year") ?? "all",
      category: value("category") ?? "all",
      sortKey,
      sortDir: dirValue === "asc" ? "asc" : "desc",
    }),
    getAllCattle(),
    getAllFinances(),
  ])

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <DollarSign className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold">Finances</h1>
        </div>
        <p className="text-muted-foreground">Track income and expenses for your farm operation.</p>
      </div>
      <FinanceTable
        records={result.items}
        allRecords={allFinances}
        allCattle={allCattle}
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        initialSearch={value("search") ?? ""}
        initialYear={value("year") ?? "all"}
        initialCategory={value("category") ?? "all"}
        initialSortKey={sortKey}
        initialSortDir={dirValue === "asc" ? "asc" : "desc"}
      />
    </div>
  )
}
