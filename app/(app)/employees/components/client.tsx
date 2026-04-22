"use client"

import { useMemo } from "react"
import { Users, Upload } from "lucide-react"

import { EmployeeRow, DepartmentRow } from "@/types"
import { DataTable } from "@/components/ui/data-table"
import { employeeColumns } from "./columns"
import { AddEmployeeDialog } from "../AddEmployeeDialog"
import { Button } from "@/components/ui/button"
import { redirect } from "next/navigation"

interface Props {
  employees: EmployeeRow[]
  departments: DepartmentRow[]
  nextEmployeeId: string
}

export function EmployeeClient({ employees, departments, nextEmployeeId }: Props) {
  // Build department options from actual DB departments + any legacy text values
  const departmentOptions = useMemo(() => {
    const seen = new Set<string>()
    // Primary: real departments table
    for (const d of departments) seen.add(d.name)
    // Fallback: legacy text column on employees (for backward compat)
    for (const e of employees) {
      if (e.department && !(e as EmployeeRow & { departments?: { name: string } | null }).departments) {
        seen.add(e.department)
      }
    }
    return Array.from(seen).sort().map((d) => ({ value: d.toLowerCase(), label: d }))
  }, [departments, employees])

  const exportConfig = {
    filename: `employees-${new Date().toISOString().slice(0, 10)}`,
    title: "Employee Directory",
    columns: [
      { header: "Employee ID",  key: "employee_id" },
      { header: "Name",         key: "name" },
      { header: "Email",        key: "email" },
      { header: "Phone",        key: "phone_number" },
      { header: "Department",   key: "department" },
      { header: "Position",     key: "position" },
      { header: "Hourly Rate",  key: "hourly_rate" },
      { header: "Joined",       key: "created_at" },
    ],
  }

  const total  = employees.length
  const byDept = useMemo(() => {
    const map: Record<string, number> = {}
    for (const e of employees) {
      const dept = (e as EmployeeRow & { departments?: { name: string } | null }).departments?.name ?? e.department ?? "Unassigned"
      map[dept] = (map[dept] ?? 0) + 1
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 4)
  }, [employees])

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Employees</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {total} employee{total !== 1 ? "s" : ""}
            {byDept.length > 0 && (
              <span className="ml-2">· {byDept.map(([d, n]) => `${n} ${d}`).join(", ")}</span>
            )}
          </p>
        </div>
        <div className="flex items-center space-x-2 justify-end">
          <Button onClick={()=>{ redirect('employees/upload')}}> <Upload /> Bulk Upload </Button>
          <AddEmployeeDialog departments={departments} nextEmployeeId={nextEmployeeId} />
        </div>
      </div>

      <div className="rounded-xl border bg-card">
        <div className="p-5">
          {employees.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mb-3">
                <Users className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="font-medium text-sm">No employees yet</p>
              <p className="text-sm text-muted-foreground mt-1 mb-4">Add your first employee to get started.</p>
              <AddEmployeeDialog departments={departments} nextEmployeeId={nextEmployeeId} />
            </div>
          ) : (
            <DataTable
              columns={employeeColumns}
              data={employees}
              searchKeys={[
                { key: "name",        label: "Name"        },
                { key: "email",       label: "Email"       },
                { key: "employee_id", label: "Employee ID" },
                { key: "phone_number",label: "Phone"       },
              ]}
              facetFilter={
                departmentOptions.length > 0
                  ? { column: "department", label: "Department", options: departmentOptions }
                  : undefined
              }
              exportConfig={exportConfig}
              pageSize={10}
            />
          )}
        </div>
      </div>
    </div>
  )
}
