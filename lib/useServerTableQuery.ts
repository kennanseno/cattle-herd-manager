"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"

export function useServerTableQuery<TSort extends string>(options: {
  pathname: string
  initialSearch?: string
  initialSortKey: TSort
  initialSortDir: "asc" | "desc"
}) {
  const router = useRouter()
  const [search, setSearch] = useState(options.initialSearch ?? "")
  const [sortKey, setSortKey] = useState<TSort>(options.initialSortKey)
  const [sortDir, setSortDir] = useState<"asc" | "desc">(options.initialSortDir)

  const updateQuery = useCallback((updates: Record<string, string | null>) => {
    const params = new URLSearchParams(window.location.search)
    for (const [key, value] of Object.entries(updates)) {
      if (!value || value === "all") params.delete(key)
      else params.set(key, value)
    }
    params.delete("page")
    router.replace(`${options.pathname}${params.size > 0 ? `?${params.toString()}` : ""}`)
  }, [options.pathname, router])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      updateQuery({ search: search.trim() || null })
    }, 300)
    return () => window.clearTimeout(timeout)
  }, [search, updateQuery])

  const setFilter = useCallback((key: string, value: string) => {
    updateQuery({ [key]: value === "all" ? null : value })
  }, [updateQuery])

  const toggleSort = useCallback((key: TSort) => {
    const nextDir = sortKey === key ? (sortDir === "asc" ? "desc" : "asc") : "asc"
    setSortKey(key)
    setSortDir(nextDir)
    updateQuery({ sort: key, dir: nextDir })
  }, [sortKey, sortDir, updateQuery])

  const goToPage = useCallback((page: number) => {
    const params = new URLSearchParams(window.location.search)
    params.set("page", String(page))
    router.replace(`${options.pathname}?${params.toString()}`)
  }, [options.pathname, router])

  return {
    search,
    setSearch,
    sortKey,
    sortDir,
    setFilter,
    toggleSort,
    goToPage,
  }
}
