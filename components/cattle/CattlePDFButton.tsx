"use client"

import { useState } from "react"
import { FileDown, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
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

  async function handleExport() {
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
    } catch (err) {
      console.error(err)
      toast.error("Failed to generate PDF")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) { setOwnerName(""); setNotes(""); setSampleCopy(false) }; setOpen(value) }}>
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
          <Button onClick={handleExport} disabled={loading || !ownerName.trim()}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Export PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
