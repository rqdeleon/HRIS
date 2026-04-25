"use client"

import { ColumnDef, Row } from "@tanstack/react-table"
import {
  MoreHorizontal,
  Copy,
  Trash2,
  RotateCcw,
  AlertCircle,
  Pencil,
  CheckCircle2,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { AttendanceDetailRow, ShiftRow } from "@/types"
import { SortableHeader } from "@/components/ui/data-table/sortable-header"
import { formatHours } from "@/lib/payroll"
import { formatTardiness } from "@/lib/shifts"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import {
  deleteAttendanceRecord,
  overrideAttendanceShift,
  revertShiftOverride,
  updateAttendanceTime,
  setOtApproval,
} from "../actions"

const OT_THRESHOLD = 8

// ── Department badge colours ───────────────────────────────────
const DEPT_COLOURS: Record<string, string> = {
  engineering: "bg-blue-50 text-blue-700",
  hr:          "bg-purple-50 text-purple-700",
  finance:     "bg-green-50 text-green-700",
  operations:  "bg-orange-50 text-orange-700",
  marketing:   "bg-pink-50 text-pink-700",
  sales:       "bg-yellow-50 text-yellow-700",
  default:     "bg-gray-100 text-gray-600",
}

function deptColour(dept: string | null) {
  if (!dept) return DEPT_COLOURS.default
  const key = dept.toLowerCase().replace(/\s+/g, "")
  return DEPT_COLOURS[key] ?? DEPT_COLOURS.default
}

// ── Edit Time Dialog ──────────────────────────────────────────
function EditTimeDialog({
  rec,
  onClose,
}: {
  rec: AttendanceDetailRow
  onClose: () => void
}) {
  const [timeIn, setTimeIn]   = useState((rec.time_in  ?? "").slice(0, 5))
  const [timeOut, setTimeOut] = useState((rec.time_out ?? "").slice(0, 5))
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleSave = async () => {
    if (!timeIn) return
    setLoading(true)
    const result = await updateAttendanceTime(
      rec.id,
      timeIn  + ":00",
      timeOut ? timeOut + ":00" : null,
    )
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success("Times updated")
      onClose()
      router.refresh()
    }
    setLoading(false)
  }

  return (
    <DialogContent className="sm:max-w-xs">
      <DialogHeader>
        <DialogTitle className="text-base">Edit Attendance Times</DialogTitle>
      </DialogHeader>

      <div className="space-y-3 py-1">
        <div className="grid gap-1.5">
          <Label htmlFor="edit_time_in" className="text-xs">Time In</Label>
          <Input
            id="edit_time_in"
            type="time"
            value={timeIn}
            onChange={(e) => setTimeIn(e.target.value)}
            className="h-8 text-sm"
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="edit_time_out" className="text-xs">Time Out</Label>
          <Input
            id="edit_time_out"
            type="time"
            value={timeOut}
            onChange={(e) => setTimeOut(e.target.value)}
            className="h-8 text-sm"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          1 hr meal break is automatically deducted from the total.
        </p>
      </div>

      <DialogFooter className="gap-2">
        <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button size="sm" onClick={handleSave} disabled={loading || !timeIn}>
          {loading ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

// ── Time cell: combined in/out + edit dialog ──────────────────
function TimeCell({ row }: { row: Row<AttendanceDetailRow> }) {
  const [open, setOpen] = useState(false)
  const rec = row.original

  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-sm tabular-nums">
        {rec.time_in?.slice(0, 5) ?? "—"}
      </span>
      <span className="text-muted-foreground text-xs">→</span>
      {rec.time_out ? (
        <span className="font-mono text-sm tabular-nums">{rec.time_out.slice(0, 5)}</span>
      ) : (
        <span className="text-xs font-medium text-yellow-600">Missing</span>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <button
          onClick={() => setOpen(true)}
          title="Edit times"
          className="ml-1 text-muted-foreground hover:text-foreground transition-colors"
        >
          <Pencil className="h-3 w-3" />
        </button>
        {open && <EditTimeDialog rec={rec} onClose={() => setOpen(false)} />}
      </Dialog>
    </div>
  )
}

// ── OT approval badge ─────────────────────────────────────────
function OtApprovalCell({ row }: { row: Row<AttendanceDetailRow> }) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const rec = row.original
  const hours = rec.hours_worked ?? 0

  if (hours <= OT_THRESHOLD) {
    return <span className="text-muted-foreground text-xs">—</span>
  }

  const approved = rec.ot_approved !== false

  const handleToggle = async () => {
    setLoading(true)
    const result = await setOtApproval(rec.id, !approved)
    if (result.error) toast.error(result.error)
    else toast.success(approved ? "OT rejected" : "OT approved")
    setLoading(false)
    router.refresh()
  }

  if (loading) return <span className="text-xs text-muted-foreground">Saving…</span>

  return (
    <button
      onClick={handleToggle}
      title={approved ? "Click to reject OT" : "Click to approve OT"}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border transition-colors ${
        approved
          ? "bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
          : "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
      }`}
    >
      {approved ? (
        <><CheckCircle2 className="h-3 w-3" /> Approved</>
      ) : (
        <><XCircle className="h-3 w-3" /> Rejected</>
      )}
    </button>
  )
}

// ── Shift cell ────────────────────────────────────────────────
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
    <div className="flex items-center gap-1">
      <select
        value={rec.shift_id ?? ""}
        onChange={(e) => { if (e.target.value) handleChange(e.target.value) }}
        className={`text-xs border rounded px-1.5 py-0.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring max-w-[110px] cursor-pointer ${
          rec.is_manual_shift
            ? "border-yellow-300 bg-yellow-50 text-yellow-800"
            : "border-border text-foreground"
        }`}
      >
        <option value="">— none —</option>
        {shifts.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>

      {rec.is_manual_shift && (
        <button
          onClick={handleRevert}
          title="Revert to auto-assigned shift"
          className="text-yellow-500 hover:text-blue-500 transition-colors"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      )}

      {!rec.shift_id && shifts.length > 0 && (
        <AlertCircle className="h-3 w-3 text-yellow-400 flex-shrink-0" />
      )}
    </div>
  )
}

// ── Actions dropdown ──────────────────────────────────────────
function ActionCell({ row }: { row: Row<AttendanceDetailRow> }) {
  const [open, setOpen]       = useState(false)
  const [loading, setLoading] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const router = useRouter()
  const rec = row.original

  const onCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copied`)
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
        className="h-7 w-7 flex items-center justify-center rounded hover:bg-muted transition-colors"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => { setOpen(false); setConfirm(false) }} />
          <div className="absolute right-0 top-full mt-1 z-50 w-44 rounded-md border bg-white shadow-md overflow-hidden">
            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Actions</div>
            <div className="h-px bg-border" />

            <button
              onClick={() => onCopy(rec.employee_email, "Email")}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs hover:bg-accent transition-colors"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Email
            </button>
            <button
              onClick={() => onCopy(rec.employee_name, "Name")}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs hover:bg-accent transition-colors"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Name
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
                    {loading ? "…" : "Yes"}
                  </button>
                  <button
                    onClick={() => setConfirm(false)}
                    className="flex-1 rounded border text-xs py-1 hover:bg-muted"
                  >
                    No
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirm(true)}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// ── Column definitions factory ────────────────────────────────
export function createAttendanceColumns(shifts: ShiftRow[]): ColumnDef<AttendanceDetailRow>[] {
  return [
    // ── Employee (name + dept) ─────────────────────────────────
    {
      id: "employee_name",
      accessorKey: "employee_name",
      header: ({ column }) => <SortableHeader column={column} label="Employee" />,
      cell: ({ row }) => {
        const dept = row.original.employee_department
        return (
          <div className="min-w-0 max-w-[180px]">
            <p className="font-medium text-sm truncate">{row.original.employee_name}</p>
            {dept && (
              <span className={`inline-block mt-0.5 px-1.5 py-0 rounded text-[11px] font-medium ${deptColour(dept)}`}>
                {dept}
              </span>
            )}
          </div>
        )
      },
      sortingFn: "alphanumeric",
    },

    // ── Department (hidden, kept for faceted filter) ───────────
    {
      id: "employee_department",
      accessorKey: "employee_department",
      header: "Department",
      cell: () => null,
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
        <span className="text-sm tabular-nums text-muted-foreground">
          {row.getValue("date")}
        </span>
      ),
      sortingFn: "alphanumeric",
    },

    // ── Time In → Time Out (editable) ─────────────────────────
    {
      id: "time",
      header: "Time",
      cell: ({ row }) => <TimeCell row={row} />,
      enableSorting: false,
    },

    // ── Hours worked ──────────────────────────────────────────
    {
      accessorKey: "hours_worked",
      header: "Hours",
      cell: ({ row }) => {
        const hours = row.getValue("hours_worked") as number | null
        if (hours == null) return <span className="text-muted-foreground text-xs">—</span>
        const isOt = hours > OT_THRESHOLD
        return (
          <span className={`text-sm font-medium tabular-nums ${isOt ? "text-orange-600" : "text-foreground"}`}>
            {formatHours(hours)}
            {isOt && <span className="text-xs ml-1 font-normal opacity-75">(OT)</span>}
          </span>
        )
      },
    },

    // ── OT approval ───────────────────────────────────────────
    {
      id: "ot_status",
      header: "OT",
      cell: ({ row }) => <OtApprovalCell row={row} />,
      enableSorting: false,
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
        const mins     = row.original.tardiness_minutes
        const hasShift = !!row.original.shift_id
        if (!hasShift) return <span className="text-muted-foreground text-xs">—</span>
        return mins > 0 ? (
          <span className="text-xs font-semibold text-red-600">
            {formatTardiness(mins)}
          </span>
        ) : (
          <span className="text-xs font-medium text-emerald-600">On time</span>
        )
      },
    },

    // ── Actions ───────────────────────────────────────────────
    {
      id: "actions",
      header: "",
      cell: ({ row }) => <ActionCell row={row} />,
      enableSorting: false,
    },
  ]
}
