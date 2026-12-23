import { getAllCattle, getPaginatedCattle, type CattleQuery } from "@/lib/data"
import { CattleTable } from "@/components/cattle/CattleTable"
import { Beef } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function CattlePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const value = (key: string) => Array.isArray(params[key]) ? params[key][0] : params[key]
  const page = Math.max(1, Number.parseInt(value("page") ?? "1", 10) || 1)
  const pageSize = 20
  const search = value("search") ?? ""
  const statusValue = value("status") ?? "active"
  const status = (["active", "sold", "deceased", "archived", "all"].includes(statusValue)
    ? statusValue
    : "active") as CattleQuery["status"]
  const sexValue = value("sex") ?? "all"
  const sex = (["male", "female", "all"].includes(sexValue)
    ? sexValue
    : "all") as CattleQuery["sex"]
  const breed = value("breed") ?? "all"
  const sortValue = value("sort") ?? "tagNumber"
  const sortKey = (["tagNumber", "dateOfBirth", "sex", "breed", "status"].includes(sortValue)
    ? sortValue
    : "tagNumber") as CattleQuery["sortKey"]
  const dirValue = value("dir") ?? "asc"
  const sortDir = (dirValue === "desc" ? "desc" : "asc") as CattleQuery["sortDir"]

  const [result, allCattle] = await Promise.all([
    getPaginatedCattle({
      page,
      pageSize,
      search,
      status,
      sex,
      breed,
      sortKey,
      sortDir,
    }),
    getAllCattle(),
  ])

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Beef className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold">Cattle Herd</h1>
        </div>
        <p className="text-muted-foreground">Manage your cattle records.</p>
      </div>
      <CattleTable
        cattle={result.items}
        allCattle={allCattle}
        breeds={result.breeds}
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        initialSearch={search}
        initialStatus={status}
        initialSex={sex}
        initialBreed={breed}
        initialSortKey={sortKey}
        initialSortDir={sortDir}
      />
    </div>
  )
}
