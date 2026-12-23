"use client"

import { useCallback, useEffect, useOptimistic, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Plus, Search, Pencil, Trash2, ChevronUp, ChevronDown,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { CattleForm } from "@/components/cattle/CattleForm"
import type { Cattle } from "@/types"
import { formatDate, isCalf, cn, formatAgeWithMonths } from "@/lib/utils"
import { PaginationBar } from "@/components/ui/pagination-bar"

type SortKey = "tagNumber" | "dateOfBirth" | "sex" | "breed" | "status"

function SortIcon({ k, sortKey, dir }: { k: string; sortKey: string; dir: "asc" | "desc" }) {
  if (sortKey !== k) return null
  return dir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
}

function statusBadge(status: Cattle["status"]) {
  const map = {
    active: "success" as const,
    sold: "secondary" as const,
    deceased: "destructive" as const,
    archived: "outline" as const,
  }
  return <Badge variant={map[status]} className="capitalize">{status}</Badge>
}

function ageLabel(dob: string) {
  return formatAgeWithMonths(dob)
}

interface CattleTableProps {
  cattle: Cattle[]
  allCattle: Cattle[]
  breeds: string[]
  page: number
  pageSize: number
  total: number
  initialSearch: string
  initialStatus: Cattle["status"] | "all"
  initialSex: Cattle["sex"] | "all"
  initialBreed: string
  initialSortKey: SortKey
  initialSortDir: "asc" | "desc"
}

export function CattleTable({
  cattle,
  allCattle,
  breeds,
  page,
  pageSize,
  total,
  initialSearch,
  initialStatus,
  initialSex,
  initialBreed,
  initialSortKey,
  initialSortDir,
}: CattleTableProps) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [optimisticCattle, removeCattleOptimistically] = useOptimistic(
    cattle,
    (rows, tagNumber: string) => rows.filter((row) => row.tagNumber !== tagNumber),
  )
  const [search, setSearch] = useState(initialSearch)
  const [filterSex, setFilterSex] = useState(initialSex)
  const [filterStatus, setFilterStatus] = useState(initialStatus)
  const [filterBreed, setFilterBreed] = useState(initialBreed)
  const [sortKey, setSortKey] = useState<SortKey>(initialSortKey)
  const [sortDir, setSortDir] = useState<"asc" | "desc">(initialSortDir)
  const [formOpen, setFormOpen] = useState(false)
  const [editCattle, setEditCattle] = useState<Cattle | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Cattle | null>(null)
  const [deleting, setDeleting] = useState(false)

  const updateQuery = useCallback((updates: Record<string, string | null>) => {
    const params = new URLSearchParams(window.location.search)
    for (const [key, value] of Object.entries(updates)) {
      if (!value || value === "all" || (key === "status" && value === "all")) params.delete(key)
      else params.set(key, value)
    }
    params.delete("page")
    router.replace(`/cattle${params.size > 0 ? `?${params.toString()}` : ""}`)
  }, [router])

  function goToPage(nextPage: number) {
    const params = new URLSearchParams(window.location.search)
    params.set("page", String(nextPage))
    router.replace(`/cattle?${params.toString()}`)
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      updateQuery({ search: search.trim() || null })
    }, 300)
    return () => window.clearTimeout(timeout)
  }, [search, updateQuery])

  function toggleSort(key: SortKey) {
    const nextDir = sortKey === key ? (sortDir === "asc" ? "desc" : "asc") : "asc"
    setSortKey(key)
    setSortDir(nextDir)
    updateQuery({ sort: key, dir: nextDir })
  }

  async function handleDelete() {
    if (!deleteTarget) return
    const tagNumber = deleteTarget.tagNumber
    setDeleting(true)
    setDeleteTarget(null)

    startTransition(async () => {
      removeCattleOptimistically(tagNumber)
      try {
        const res = await fetch(`/api/cattle/${encodeURIComponent(tagNumber)}`, { method: "DELETE" })
        if (!res.ok) throw new Error("Failed to archive")
        toast.success(`${tagNumber} archived`)
        router.refresh()
      } catch {
        toast.error("Failed to archive cattle")
        router.refresh()
      } finally {
        setDeleting(false)
      }
    })
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by tag, name, breed, sire or dam..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={filterStatus} onValueChange={(value) => {
          const next = value as Cattle["status"] | "all"
          setFilterStatus(next)
          updateQuery({ status: next === "all" ? null : next })
        }}>
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="sold">Sold</SelectItem>
            <SelectItem value="deceased">Deceased</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterSex} onValueChange={(value) => {
          const next = value as Cattle["sex"] | "all"
          setFilterSex(next)
          updateQuery({ sex: next === "all" ? null : next })
        }}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sex</SelectItem>
            <SelectItem value="female">Female</SelectItem>
            <SelectItem value="male">Male</SelectItem>
          </SelectContent>
        </Select>
        {breeds.length > 1 && (
          <Select value={filterBreed} onValueChange={(value) => {
            setFilterBreed(value)
            updateQuery({ breed: value === "all" ? null : value })
          }}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Breeds</SelectItem>
              {breeds.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Button onClick={() => { setEditCattle(null); setFormOpen(true) }}>
          <Plus className="mr-2 h-4 w-4" /> Add Cattle
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="cursor-pointer select-none" onClick={() => toggleSort("tagNumber")}>
                <span className="flex items-center gap-1">Tag # <SortIcon k="tagNumber" sortKey={sortKey} dir={sortDir} /></span>
              </TableHead>
              <TableHead>Nickname</TableHead>
              <TableHead className="cursor-pointer select-none" onClick={() => toggleSort("dateOfBirth")}>
                <span className="flex items-center gap-1">DOB <SortIcon k="dateOfBirth" sortKey={sortKey} dir={sortDir} /></span>
              </TableHead>
              <TableHead>Age</TableHead>
              <TableHead className="cursor-pointer select-none" onClick={() => toggleSort("sex")}>
                <span className="flex items-center gap-1">Sex <SortIcon k="sex" sortKey={sortKey} dir={sortDir} /></span>
              </TableHead>
              <TableHead className="cursor-pointer select-none" onClick={() => toggleSort("breed")}>
                <span className="flex items-center gap-1">Breed <SortIcon k="breed" sortKey={sortKey} dir={sortDir} /></span>
              </TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {optimisticCattle.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                  {total === 0 ? "No cattle match your filters." : "No cattle match your search."}
                </TableCell>
              </TableRow>
            ) : (
              optimisticCattle.map((c) => (
                <TableRow
                  key={c.tagNumber}
                  className="cursor-pointer hover:bg-primary/15 dark:hover:bg-primary/20"
                  onClick={(event) => {
                    if (event.target instanceof Element && event.target.closest("a, button, input, select, textarea")) return
                    router.push(`/cattle/${encodeURIComponent(c.tagNumber)}`)
                  }}
                >
                  <TableCell className="font-mono font-semibold">{c.tagNumber}</TableCell>
                  <TableCell className="text-muted-foreground">{c.nickname || "—"}</TableCell>
                  <TableCell>{formatDate(c.dateOfBirth)}</TableCell>
                  <TableCell>
                    <span className={cn(isCalf(c.dateOfBirth) && "text-amber-600 font-medium")}>
                      {ageLabel(c.dateOfBirth)}
                    </span>
                    {isCalf(c.dateOfBirth) && <Badge variant="warning" className="ml-1 text-xs">Calf</Badge>}
                  </TableCell>
                  <TableCell>
                    <span className={c.sex === "male" ? "text-blue-500" : "text-pink-500"} aria-hidden>
                      {c.sex === "male" ? "♂" : "♀"}
                    </span>
                    {" "}<span className="capitalize">{c.sex}</span>
                  </TableCell>
                  <TableCell>{c.breed}</TableCell>
                  <TableCell>{statusBadge(c.status)}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => { setEditCattle(c); setFormOpen(true) }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(c)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PaginationBar page={page} pageSize={pageSize} total={total} onPage={goToPage} label="cattle" />

      <CattleForm
        open={formOpen}
        onOpenChange={setFormOpen}
        cattle={editCattle}
        allCattle={allCattle}
        onSuccess={() => startTransition(() => router.refresh())}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Cattle?</AlertDialogTitle>
            <AlertDialogDescription>
              This will archive <strong>{deleteTarget?.tagNumber}</strong>
              {deleteTarget?.nickname ? ` (${deleteTarget.nickname})` : ""}. The record will be preserved but marked as archived. This action can be reversed by editing the cattle.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? "Archiving..." : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
