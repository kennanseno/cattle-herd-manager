"use client"

import { useEffect, useState } from "react"
import { History, Loader2, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { AuditHistoryRecord } from "@/types"

const TABLE_LABELS: Record<AuditHistoryRecord["tableName"], string> = {
  cattle: "Cattle",
  breeding: "Breeding",
  health: "Health",
  finances: "Finances",
}

const ACTION_LABELS: Record<AuditHistoryRecord["action"], string> = {
  insert: "Created",
  update: "Updated",
  delete: "Deleted",
}

function formatTimestamp(timestamp: string) {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return timestamp
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

function summarizeRecord(record: AuditHistoryRecord) {
  const data = record.action === "delete" ? record.oldData : record.newData
  if (!data) return "—"

  const candidates = ["tag_number", "tagNumber", "name", "description", "vaccination_type", "category"]
  const match = candidates
    .map((key) => data[key])
    .find((value) => typeof value === "string" && value.trim())

  return typeof match === "string" ? match : record.recordKey
}

export function AuditHistoryCard() {
  const [records, setRecords] = useState<AuditHistoryRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [tableFilter, setTableFilter] = useState("all")
  const [actionFilter, setActionFilter] = useState("all")

  async function loadAuditHistory() {
    setLoading(true)
    try {
      const response = await fetch("/api/audit?limit=100", { cache: "no-store" })
      if (!response.ok) throw new Error("Failed to load audit history")
      setRecords(await response.json() as AuditHistoryRecord[])
    } catch {
      toast.error("Failed to load audit history")
      setRecords([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()

    async function loadInitialHistory() {
      setLoading(true)
      try {
        const response = await fetch("/api/audit?limit=100", {
          cache: "no-store",
          signal: controller.signal,
        })
        if (!response.ok) throw new Error("Failed to load audit history")
        setRecords(await response.json() as AuditHistoryRecord[])
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
        toast.error("Failed to load audit history")
        setRecords([])
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadInitialHistory()
    return () => controller.abort()
  }, [])

  const filtered = records.filter((record) =>
    (tableFilter === "all" || record.tableName === tableFilter) &&
    (actionFilter === "all" || record.action === actionFilter)
  )

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Audit History
            </CardTitle>
            <CardDescription>Recent record changes for this farm.</CardDescription>
          </div>
          <Button variant="outline" size="icon" onClick={() => void loadAuditHistory()} disabled={loading} aria-label="Refresh audit history">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Select value={tableFilter} onValueChange={setTableFilter}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All records</SelectItem>
              <SelectItem value="cattle">Cattle</SelectItem>
              <SelectItem value="breeding">Breeding</SelectItem>
              <SelectItem value="health">Health</SelectItem>
              <SelectItem value="finances">Finances</SelectItem>
            </SelectContent>
          </Select>
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All actions</SelectItem>
              <SelectItem value="insert">Created</SelectItem>
              <SelectItem value="update">Updated</SelectItem>
              <SelectItem value="delete">Deleted</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="flex min-h-32 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading audit history
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border p-6 text-center text-sm text-muted-foreground">
            No matching audit history.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Record</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Summary</TableHead>
                <TableHead className="text-right">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((record) => (
                <TableRow key={record.id}>
                  <TableCell>
                    <div className="font-medium">{TABLE_LABELS[record.tableName as AuditHistoryRecord["tableName"]] ?? record.tableName}</div>
                    <div className="max-w-32 truncate font-mono text-xs text-muted-foreground">{record.recordKey}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={record.action === "delete" ? "destructive" : record.action === "insert" ? "success" : "secondary"}>
                      {ACTION_LABELS[record.action] ?? record.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-48 truncate">{summarizeRecord(record)}</TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">{formatTimestamp(record.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
