"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { AttendanceDetailRow, ShiftRow } from "@/types"
import { DataTable } from "@/components/ui/data-table"
import { createAttendanceColumns } from "./columns"
import { Button } from "@/components/ui/button"

type DateFilter = "today" | "week" | "month" | "all"

const DATE_FILTERS: { value: DateFilter; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week",  label: "Last 7 Days" },
  { value: "month", label: "This Month" },
  { value: "all",   label: "All" },
]

interface Props {
  attendance: AttendanceDetailRow[]
  shifts: ShiftRow[]
}

export function AttendanceClient({ attendance, shifts }: Props) {
  const router = useRouter()
  const [dateFilter, setDateFilter] = useState<DateFilter>("month")

  // Stable today string (avoid recalculating every render)
  const todayStr = useMemo(() => {
    const d = new Date()
    d.setHours(12, 0, 0, 0)
    return d.toISOString().slice(0, 10)
  }, [])

  // Apply date range filter
  const filteredByDate = useMemo(() => {
    if (dateFilter === "all") return attendance

    if (dateFilter === "today") {
      return attendance.filter((r) => r.date === todayStr)
    }

    if (dateFilter === "week") {
      const cutoff = new Date(todayStr)
      cutoff.setDate(cutoff.getDate() - 6)
      const cutoffStr = cutoff.toISOString().slice(0, 10)
      return attendance.filter((r) => r.date >= cutoffStr && r.date <= todayStr)
    }

    // "month" — current calendar month
    const monthStart = todayStr.slice(0, 7) + "-01"
    return attendance.filter((r) => r.date >= monthStart && r.date <= todayStr)
  }, [attendance, dateFilter, todayStr])

  // Derive department options from the full dataset (not filtered)
  const departmentOptions = useMemo(() => {
    const seen = new Set<string>()
    for (const rec of attendance) {
      if (rec.employee_department) seen.add(rec.employee_department)
    }
    return Array.from(seen)
      .sort()
      .map((d) => ({ value: d.toLowerCase(), label: d }))
  }, [attendance])

  const columns = useMemo(() => createAttendanceColumns(shifts), [shifts])

  const exportConfig = {
    filename: `attendance-${todayStr}`,
    title: "Attendance Records",
    columns: [
      { header: "Employee",          key: "employee_name" },
      { header: "Department",        key: "employee_department" },
      { header: "Date",              key: "date" },
      { header: "Time In",           key: "time_in" },
      { header: "Time Out",          key: "time_out" },
      { header: "Hours",             key: "hours_worked" },
      { header: "Shift",             key: "shift_name" },
      { header: "Tardiness (min)",   key: "tardiness_minutes" },
      { header: "OT Approved",       key: "ot_approved" },
    ],
  }

  return (
    <div className="space-y-4">
      {/* ── Header ──────────────────────────────────────────── */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Attendance Records</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {filteredByDate.length} record{filteredByDate.length !== 1 ? "s" : ""}
            {dateFilter !== "all" && (
              <span className="ml-1 text-xs">
                · {DATE_FILTERS.find((f) => f.value === dateFilter)?.label}
              </span>
            )}
          </p>
        </div>
        <Button
          onClick={() => router.push("/attendance/upload")}
          className="bg-foreground text-background hover:text-foreground hover:bg-background"
        >
          + New Attendance
        </Button>
      </div>

      {/* ── Date range quick filter ──────────────────────────── */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {DATE_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setDateFilter(f.value)}
            className={`h-7 px-3 rounded-md text-xs font-medium border transition-colors ${
              dateFilter === f.value
                ? "bg-foreground text-background border-foreground"
                : "bg-background text-muted-foreground border-input hover:bg-muted"
            }`}
          >
            {f.label}
          </button>
        ))}
        <span className="text-xs text-muted-foreground ml-1">
          {todayStr}
        </span>
      </div>

      {/* ── Table ───────────────────────────────────────────── */}
      <div className="rounded-xl border bg-card">
        <div className="p-5">
          <DataTable
            key={dateFilter}
            columns={columns}
            data={filteredByDate}
            searchKeys={[
              { key: "employee_name",  label: "Name" },
              { key: "employee_email", label: "Email" },
            ]}
            facetFilter={
              departmentOptions.length > 0
                ? {
                    column:  "employee_department",
                    label:   "Department",
                    options: departmentOptions,
                  }
                : undefined
            }
            exportConfig={exportConfig}
            pageSize={15}
            initialColumnVisibility={{ employee_department: false }}
            initialSorting={[{ id: "date", desc: true }]}
          />
        </div>
      </div>
    </div>
  )
}
