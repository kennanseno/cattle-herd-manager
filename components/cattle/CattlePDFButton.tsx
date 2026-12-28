"use client"

import { useState } from "react"
import { Copy, FileDown, Link2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import type { Cattle, FarmSettings } from "@/types"

interface CattlePDFButtonProps {
  cattle: Cattle
  allCattle: Cattle[]
  settings: FarmSettings
}

export function CattlePDFButton({ cattle, allCattle, settings }: CattlePDFButtonProps) {
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [ownerName, setOwnerName] = useState("")
  const [notes, setNotes] = useState("")
  const [sampleCopy, setSampleCopy] = useState(false)
  const [actionMode, setActionMode] = useState<"download" | "link">("download")
  const [expiryDate, setExpiryDate] = useState(() => {
    const date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    return date.toISOString().slice(0, 10)
  })
  const [minimumExpiryDate] = useState(() => {
    const date = new Date(Date.now() + 24 * 60 * 60 * 1000)
    return date.toISOString().slice(0, 10)
  })
  const [shareUrl, setShareUrl] = useState("")
  const [expiryPreset, setExpiryPreset] = useState("24h")

  async function handleDownload() {
    const trimmedOwnerName = ownerName.trim()
    if (!trimmedOwnerName) {
      toast.error("Enter the new owner's name")
      return
    }

    setLoading(true)
    try {
      // Dynamically import to avoid SSR issues with @react-pdf/renderer
      const { generateCattlePDF } = await import("@/components/cattle/CattlePDFDocument")
      const certificateId = crypto.randomUUID()
      const generatedAt = new Date().toISOString()
      await generateCattlePDF(cattle, allCattle, settings, certificateId, generatedAt, trimmedOwnerName, sampleCopy)

      // Log the generation so it appears in the certificate history.
      try {
        const historyResponse = await fetch(`/api/cattle/${encodeURIComponent(cattle.tagNumber)}/pdf-exports`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: certificateId, generatedAt, ownerName: trimmedOwnerName, notes, sampleCopy }),
        })
        if (!historyResponse.ok) throw new Error("Failed to record export history")
      } catch {
        toast.error("PDF downloaded, but the export history could not be saved")
      }
      setOpen(false)
      setOwnerName("")
      setNotes("")
      setSampleCopy(false)
      setShareUrl("")
      setActionMode("download")
      setExpiryPreset("24h")
    } catch (err) {
      console.error(err)
      toast.error("Failed to generate PDF")
    } finally {
      setLoading(false)
    }
  }

  async function handleGenerateLink() {
    const trimmedOwnerName = ownerName.trim()
    if (!trimmedOwnerName) {
      toast.error("Enter the new owner's name")
      return
    }

    if (!expiryDate) {
      toast.error("Choose an expiry date")
      return
    }

    let expiresAt: Date
    if (expiryPreset === "custom") {
      expiresAt = new Date(`${expiryDate}T23:59:59.999Z`)
    } else {
      const presetDays: Record<string, number> = {
        "24h": 1,
        "7d": 7,
        "30d": 30,
        "90d": 90,
        "1y": 365,
      }
      expiresAt = new Date(Date.now() + presetDays[expiryPreset] * 24 * 60 * 60 * 1000)
    }
    if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) {
      toast.error("Expiry date must be in the future")
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`/api/cattle/${encodeURIComponent(cattle.tagNumber)}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerName: trimmedOwnerName,
          notes,
          sampleCopy,
          expiresAt: expiresAt.toISOString(),
        }),
      })
      const result = await response.json().catch(() => null) as { url?: string; error?: string } | null
      if (!response.ok || !result?.url) {
        throw new Error(result?.error || "Failed to generate link")
      }

      setShareUrl(result.url)
      toast.success("Share link generated")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to generate share link")
    } finally {
      setLoading(false)
    }
  }

  async function copyShareUrl() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success("Share link copied")
    } catch {
      toast.error("Failed to copy share link")
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (!value) {
        setOwnerName("")
        setNotes("")
        setSampleCopy(false)
        setShareUrl("")
        setActionMode("download")
        setExpiryPreset("24h")
      }
      setOpen(value)
    }}>
      <Button variant="outline" onClick={() => setOpen(true)} disabled={loading}>
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
        Export PDF
      </Button>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export PDF Certificate</DialogTitle>
          <DialogDescription>
            Enter the new owner&apos;s name for the certificate. You can also add an optional note for the export history.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <label htmlFor="export-owner-name" className="cursor-pointer text-sm font-medium text-slate-900">Name of new owner</label>
          <Input
            id="export-owner-name"
            value={ownerName}
            onChange={(event) => setOwnerName(event.target.value)}
            placeholder="Enter owner's full name"
            autoComplete="name"
            required
            disabled={sampleCopy}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="export-notes" className="cursor-pointer text-sm font-medium text-slate-900">Export notes</label>
          <Textarea
            id="export-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Reason for export, recipient, or other context (optional)"
            rows={5}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={actionMode === "download" ? "default" : "outline"}
            onClick={() => setActionMode("download")}
            disabled={loading}
          >
            <FileDown className="mr-2 h-4 w-4" /> Download PDF
          </Button>
          <Button
            type="button"
            variant={actionMode === "link" ? "default" : "outline"}
            onClick={() => setActionMode("link")}
            disabled={loading}
          >
            <Link2 className="mr-2 h-4 w-4" /> Generate URL
          </Button>
        </div>

        {actionMode === "link" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="share-expiry-preset" className="cursor-pointer text-sm font-medium text-slate-900">Link validity</label>
              <Select value={expiryPreset} onValueChange={setExpiryPreset}>
                <SelectTrigger id="share-expiry-preset"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="24h">24 hours</SelectItem>
                  <SelectItem value="7d">7 days</SelectItem>
                  <SelectItem value="30d">30 days</SelectItem>
                  <SelectItem value="90d">90 days</SelectItem>
                  <SelectItem value="1y">1 year</SelectItem>
                  <SelectItem value="custom">Custom date</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {expiryPreset === "custom" && (
              <div className="space-y-2">
                <label htmlFor="share-expiry" className="cursor-pointer text-sm font-medium text-slate-900">Expires on</label>
                <Input
                  id="share-expiry"
                  type="date"
                  value={expiryDate}
                  onChange={(event) => setExpiryDate(event.target.value)}
                  min={minimumExpiryDate}
                  required
                />
              </div>
            )}
          </div>
        )}

        {shareUrl && (
          <div className="flex gap-2">
            <Input value={shareUrl} readOnly className="font-mono text-xs" onFocus={(event) => event.target.select()} />
            <Button type="button" variant="outline" size="icon" onClick={() => void copyShareUrl()} aria-label="Copy share link">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        )}

        <label htmlFor="export-sample-copy" className="flex cursor-pointer items-center gap-2">
          <Checkbox
            id="export-sample-copy"
            checked={sampleCopy}
            onCheckedChange={(checked) => {
              const isSampleCopy = checked === true
              setSampleCopy(isSampleCopy)
              setOwnerName(isSampleCopy ? "SAMPLE COPY" : "")
            }}
          />
          <span className="text-sm font-medium text-foreground">Add SAMPLE COPY watermark.</span>
        </label>

        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={actionMode === "download" ? () => void handleDownload() : () => void handleGenerateLink()}
            disabled={loading || !ownerName.trim()}
          >
            {loading
              ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              : actionMode === "link" ? "Generate URL" : "Export PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
