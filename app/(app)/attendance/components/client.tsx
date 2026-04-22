"use client"

import { useMemo } from "react"
import { redirect } from "next/navigation"

import { AttendanceDetailRow, ShiftRow } from "@/types"
import { DataTable } from "@/components/ui/data-table"
import { createAttendanceColumns } from "./columns"
import { Button } from "@/components/ui/button"

interface Props {
  attendance: AttendanceDetailRow[]
  shifts: ShiftRow[]
}

export function AttendanceClient({ attendance, shifts }: Props) {
  // Derive unique department options for the faceted filter from actual data
  const departmentOptions = useMemo(() => {
    const seen = new Set<string>()
    for (const rec of attendance) {
      if (rec.employee_department) seen.add(rec.employee_department)
    }
    return Array.from(seen)
      .sort()
      .map((d) => ({ value: d.toLowerCase(), label: d }))
  }, [attendance])

  // Normalise department for filtering: bring it to lowercase so the
  // filterFn comparison (which also lowercases) works correctly
  const normalisedData = useMemo(
    () =>
      attendance.map((rec) => ({
        ...rec,
        // Keep original for display; filterFn compares lowercased internally
      })),
    [attendance]
  )

  const columns = useMemo(() => createAttendanceColumns(shifts), [shifts])

  // Export config: flat keys that exist on AttendanceDetailRow
  const exportConfig = {
    filename: `attendance-${new Date().toISOString().slice(0, 10)}`,
    title: "Attendance Records",
    columns: [
      { header: "Employee",   key: "employee_name" },
      { header: "Email",      key: "employee_email" },
      { header: "Department", key: "employee_department" },
      { header: "Date",       key: "date" },
      { header: "Time In",    key: "time_in" },
      { header: "Time Out",   key: "time_out" },
      { header: "Hours",      key: "hours_worked" },
      { header: "Shift",      key: "shift_name" },
      { header: "Tardiness (min)", key: "tardiness_minutes" },
    ],
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Attendance Records</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {attendance.length} record{attendance.length !== 1 ? "s" : ""} · sorted by date descending by default
          </p>
        </div>
        <div>
          <Button
            onClick={()=>redirect('/attendance/upload')}
            className="bg-foreground text-background hover:text-foreground hover:bg-background"
          >
            + New Attendance
          </Button>
        </div>
      </div>

      <div className="rounded-xl border bg-card">
        <div className="p-5">
          <DataTable
            columns={columns}
            data={normalisedData}
            searchKeys={[
              { key: "employee_name",  label: "Name"  },
              { key: "employee_email", label: "Email" },
            ]}
            facetFilter={
              departmentOptions.length > 0
                ? {
                    column: "employee_department",
                    label:  "Department",
                    options: departmentOptions,
                  }
                : undefined
            }
            exportConfig={exportConfig}
            pageSize={15}
          />
        </div>
      </div>
    </div>
  )
}
