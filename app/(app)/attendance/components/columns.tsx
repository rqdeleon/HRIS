"use client"

import { ColumnDef, Row } from "@tanstack/react-table"
import { MoreHorizontal, Copy, Trash2, RotateCcw, AlertCircle } from "lucide-react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { AttendanceDetailRow, ShiftRow } from "@/types"
import { SortableHeader } from "@/components/ui/data-table/sortable-header"
import { formatHours } from "@/lib/payroll"
import { formatTardiness } from "@/lib/shifts"
import {
  deleteAttendanceRecord,
  overrideAttendanceShift,
  revertShiftOverride,
} from "../actions"

// ── Department badge colours (cycles through palette) ─────────
const DEPT_COLOURS: Record<string, string> = {
  engineering:  "bg-blue-50 text-blue-700 border-blue-200",
  hr:           "bg-purple-50 text-purple-700 border-purple-200",
  finance:      "bg-green-50 text-green-700 border-green-200",
  operations:   "bg-orange-50 text-orange-700 border-orange-200",
  marketing:    "bg-pink-50 text-pink-700 border-pink-200",
  sales:        "bg-yellow-50 text-yellow-700 border-yellow-200",
  default:      "bg-gray-50 text-gray-700 border-gray-200",
}

function deptBadge(dept: string | null) {
  if (!dept) return null
  const key = dept.toLowerCase().replace(/\s+/g, "")
  const cls = DEPT_COLOURS[key] ?? DEPT_COLOURS.default
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium border ${cls}`}>
      {dept}
    </span>
  )
}

// ── Cell: Actions dropdown ─────────────────────────────────────
function ActionCell({
  row,
  shifts,
}: {
  row: Row<AttendanceDetailRow>
  shifts: ShiftRow[]
}) {
  const [open, setOpen]         = useState(false)
  const [loading, setLoading]   = useState(false)
  const [confirm, setConfirm]   = useState(false)
  const router = useRouter()

  const rec = row.original

  const onCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copied to clipboard`)
    setOpen(false)
  }

  const onDelete = async () => {
    setLoading(true)
    const result = await deleteAttendanceRecord(rec.id)
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success("Record deleted")
      router.refresh()
    }
    setLoading(false)
    setConfirm(false)
    setOpen(false)
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="h-8 w-8 flex items-center justify-center rounded-md hover:bg-muted transition-colors"
        aria-label="Open actions"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => { setOpen(false); setConfirm(false) }} />
          <div className="absolute right-0 top-full mt-1 z-50 w-48 rounded-md border bg-white shadow-md overflow-hidden">
            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Actions</div>
            <div className="h-px bg-border" />

            <button
              onClick={() => onCopy(rec.employee_email, "Email")}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors"
            >
              <Copy className="h-4 w-4" /> Copy Email
            </button>

            <button
              onClick={() => onCopy(rec.employee_name, "Name")}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors"
            >
              <Copy className="h-4 w-4" /> Copy Name
            </button>

            <div className="h-px bg-border" />

            {confirm ? (
              <div className="px-3 py-2 space-y-1.5">
                <p className="text-xs text-destructive font-medium">Delete this record?</p>
                <div className="flex gap-1.5">
                  <button
                    onClick={onDelete}
                    disabled={loading}
                    className="flex-1 rounded bg-destructive text-destructive-foreground text-xs py-1 hover:opacity-90 disabled:opacity-50"
                  >
                    {loading ? "…" : "Yes, delete"}
                  </button>
                  <button
                    onClick={() => setConfirm(false)}
                    className="flex-1 rounded border text-xs py-1 hover:bg-muted"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirm(true)}
                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors"
              >
                <Trash2 className="h-4 w-4" /> Delete Record
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// ── Shift cell with inline dropdown + override/revert ──────────
function ShiftCell({
  row,
  shifts,
}: {
  row: Row<AttendanceDetailRow>
  shifts: ShiftRow[]
}) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const rec = row.original

  const handleChange = async (shiftId: string) => {
    setLoading(true)
    const result = await overrideAttendanceShift(rec.id, shiftId)
    if (result.error) toast.error(result.error)
    else toast.success("Shift updated")
    setLoading(false)
    router.refresh()
  }

  const handleRevert = async () => {
    setLoading(true)
    const result = await revertShiftOverride(rec.id)
    if (result.error) toast.error(result.error)
    else toast.success("Reverted to auto-assigned shift")
    setLoading(false)
    router.refresh()
  }

  if (loading) return <span className="text-xs text-muted-foreground">Saving…</span>

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <select
        value={rec.shift_id ?? ""}
        onChange={(e) => { if (e.target.value) handleChange(e.target.value) }}
        className={`text-xs border rounded-md px-2 py-1 bg-background focus:outline-none focus:ring-1 focus:ring-ring max-w-[140px] cursor-pointer ${
          rec.is_manual_shift
            ? "border-yellow-300 bg-yellow-50 text-yellow-800"
            : rec.shift_id
            ? "border-border text-foreground"
            : "border-border text-muted-foreground"
        }`}
      >
        <option value="">— no shift —</option>
        {shifts.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>

      {rec.is_manual_shift && (
        <div className="flex items-center gap-1">
          <span className="text-xs bg-yellow-50 text-yellow-700 border border-yellow-200 px-1.5 py-0.5 rounded font-medium leading-none">
            Manual
          </span>
          <button
            onClick={handleRevert}
            title="Revert to auto-assigned shift"
            className="text-muted-foreground hover:text-blue-500 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {!rec.shift_id && shifts.length > 0 && (
        <AlertCircle className="h-3.5 w-3.5 text-yellow-400 flex-shrink-0" />
      )}
    </div>
  )
}

// ── Column definitions factory (needs shifts for the shift cell) ─
export function createAttendanceColumns(shifts: ShiftRow[]): ColumnDef<AttendanceDetailRow>[] {
  return [
    // ── Employee ───────────────────────────────────────────────
    {
      id: "employee_name",
      accessorKey: "employee_name",
      header: ({ column }) => <SortableHeader column={column} label="Employee" />,
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="font-medium text-sm text-foreground truncate">{row.original.employee_name}</p>
          <p className="text-xs text-muted-foreground truncate">{row.original.employee_email}</p>
        </div>
      ),
      // Custom sort: case-insensitive
      sortingFn: "alphanumeric",
    },

    // ── Department ────────────────────────────────────────────
    {
      id: "employee_department",
      accessorKey: "employee_department",
      header: ({ column }) => <SortableHeader column={column} label="Department" />,
      cell: ({ row }) => deptBadge(row.original.employee_department) ?? <span className="text-muted-foreground text-xs">—</span>,
      // filterFn for faceted filter: value is string[]
      filterFn: (row, _id, filterValue: string[]) => {
        if (!filterValue?.length) return true
        const dept = row.original.employee_department?.toLowerCase() ?? ""
        return filterValue.some((v) => v.toLowerCase() === dept)
      },
    },

    // ── Date ──────────────────────────────────────────────────
    {
      accessorKey: "date",
      header: ({ column }) => <SortableHeader column={column} label="Date" />,
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{row.getValue("date")}</span>
      ),
      // Sorts lexicographically — works correctly for ISO dates (YYYY-MM-DD)
      sortingFn: "alphanumeric",
    },

    // ── Time In ───────────────────────────────────────────────
    {
      accessorKey: "time_in",
      header: "Time In",
      cell: ({ row }) => (
        <span className="text-sm font-mono tabular-nums">
          {(row.getValue("time_in") as string)?.slice(0, 5)}
        </span>
      ),
    },

    // ── Time Out ──────────────────────────────────────────────
    {
      accessorKey: "time_out",
      header: "Time Out",
      cell: ({ row }) => {
        const val = row.getValue("time_out") as string | null
        return val ? (
          <span className="text-sm font-mono tabular-nums">{val.slice(0, 5)}</span>
        ) : (
          <span className="text-xs font-medium text-yellow-600">Missing</span>
        )
      },
    },

    // ── Hours worked ──────────────────────────────────────────
    {
      accessorKey: "hours_worked",
      header: "Hours",
      cell: ({ row }) => {
        const hours = row.getValue("hours_worked") as number | null
        if (hours == null) return <span className="text-muted-foreground">—</span>
        return (
          <span className={`text-sm font-medium ${hours > 8 ? "text-orange-600" : "text-foreground"}`}>
            {formatHours(hours)}
            {hours > 8 && <span className="text-xs ml-1 font-normal">(OT)</span>}
          </span>
        )
      },
    },

    // ── Shift ─────────────────────────────────────────────────
    {
      id: "shift",
      header: "Shift",
      cell: ({ row }) => <ShiftCell row={row} shifts={shifts} />,
      enableSorting: false,
    },

    // ── Tardiness ─────────────────────────────────────────────
    {
      accessorKey: "tardiness_minutes",
      header: "Tardiness",
      cell: ({ row }) => {
        const mins = row.original.tardiness_minutes
        const hasShift = !!row.original.shift_id
        if (!hasShift) return <span className="text-muted-foreground text-xs">—</span>
        return mins > 0 ? (
          <div className="text-right">
            <span className="text-xs font-semibold text-red-600">−{mins} min</span>
            <p className="text-xs text-muted-foreground">{formatTardiness(mins)}</p>
          </div>
        ) : (
          <span className="text-xs font-medium text-emerald-600">✓ On time</span>
        )
      },
    },

    // ── Actions ───────────────────────────────────────────────
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => <ActionCell row={row} shifts={shifts} />,
      enableSorting: false,
    },
  ]
}
