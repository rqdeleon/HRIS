"use client"

import { FileDown, Printer } from "lucide-react"
import { useState } from "react"
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportColumn {
  header: string
  key: string
}

interface DataTableExportProps<TData> {
  data: TData[]
  filename: string
  title: string
  columns: ExportColumn[]
}

export function DataTableExport<TData>({
  data,
  filename,
  title,
  columns,
}: DataTableExportProps<TData>) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  // ── CSV export (no external dep needed) ──────────────────────
  const handleCSV = () => {
    const headers = columns.map((c) => c.header)
    const rows = data.map((row) =>
      columns.map((col) => {
        const val = getNestedValue(row as Record<string, unknown>, col.key)
        // Wrap in quotes if contains comma/newline
        const str = val == null ? "" : String(val)
        return str.includes(",") || str.includes("\n") ? `"${str.replace(/"/g, '""')}"` : str
      })
    )

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    downloadBlob(csv, `${filename}.csv`, "text/csv;charset=utf-8;")
    setOpen(false)
  }

  // ── PDF export via jspdf + autotable ─────────────────────────
  const handlePDF = async () => {
    setLoading(true)
    try {
      // Dynamic import — avoids SSR issues and keeps initial bundle small

      const doc = new jsPDF({ orientation: "landscape" })

      // Title
      doc.setFontSize(14)
      doc.setFont("helvetica", "bold")
      doc.text(title, 14, 16)

      doc.setFontSize(9)
      doc.setFont("helvetica", "normal")
      doc.setTextColor(100)
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 22)
      doc.text(`Total records: ${data.length}`, 14, 27)

      const head = [columns.map((c) => c.header)]
      const body = data.map((row) =>
        columns.map((col) => {
          const val = getNestedValue(row as Record<string, unknown>, col.key)
          return val == null ? "—" : String(val)
        })
      )

      autoTable(doc, {
        head,
        body,
        startY: 32,
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: {
          fillColor: [37, 99, 235], // blue-600
          textColor: 255,
          fontStyle: "bold",
        },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        margin: { left: 14, right: 14 },
      })

      doc.save(`${filename}.pdf`)
    } catch (err) {
      console.error("PDF export failed:", err)
      alert("PDF export failed. Please try again.")
    } finally {
      setLoading(false)
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 h-9 px-3 rounded-md border border-input bg-background text-sm hover:bg-accent hover:text-accent-foreground transition-colors"
        title="Export data"
      >
        <Printer className="h-4 w-4" />
        Export
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-50 w-36 rounded-md border bg-popover shadow-md overflow-hidden">
            <button
              onClick={handleCSV}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              <FileDown className="h-4 w-4" />
              Export CSV
            </button>
            <button
              onClick={handlePDF}
              disabled={loading}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-50"
            >
              <FileDown className="h-4 w-4" />
              {loading ? "Generating…" : "Export PDF"}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

// ── Utility: resolve dot-notation or nested object keys ────────
// e.g. key "employees.name" or key "employee_name"
function getNestedValue(obj: Record<string, unknown>, key: string): unknown {
  if (key.includes(".")) {
    return key
      .split(".")
      .reduce<unknown>((acc, k) => (acc && typeof acc === "object" ? (acc as Record<string, unknown>)[k] : undefined), obj)
  }
  return obj[key]
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
