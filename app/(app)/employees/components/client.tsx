"use client"

import { useMemo, useState } from "react"
import { Users, Upload, AlertTriangle, Cake, UserPlus, X } from "lucide-react"
import Link from "next/link"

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
  endingContracts: EmployeeRow[]
  birthdaysThisMonth: EmployeeRow[]
  newHiresThisMonth: EmployeeRow[]
}

type AlertModal = 'contracts' | 'birthdays' | 'newhires' | null

function AlertCard({
  icon: Icon,
  count,
  label,
  sublabel,
  colorClass,
  onClick,
}: {
  icon: React.ElementType
  count: number
  label: string
  sublabel: string
  colorClass: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left bg-white rounded-xl border p-4 hover:shadow-sm transition-shadow ${count > 0 ? 'border-current/20' : 'border-gray-200'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-2xl font-bold ${count > 0 ? colorClass : 'text-gray-400'}`}>{count}</p>
          <p className="text-sm font-medium text-gray-700 mt-0.5">{label}</p>
          <p className="text-xs text-gray-400 mt-0.5">{sublabel}</p>
        </div>
        <div className={`p-2 rounded-lg ${count > 0 ? `bg-current/10` : 'bg-gray-50'}`}>
          <Icon className={`w-5 h-5 ${count > 0 ? colorClass : 'text-gray-300'}`} />
        </div>
      </div>
      {count > 0 && (
        <p className={`text-xs mt-3 font-medium ${colorClass}`}>View employees →</p>
      )}
    </button>
  )
}

function EmployeeListModal({
  title,
  employees,
  onClose,
}: {
  title: string
  employees: EmployeeRow[]
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">{title}</h3>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-gray-50">
          {employees.map(e => {
            const dept = (e as EmployeeRow & { departments?: { name: string } | null }).departments?.name ?? e.department
            return (
              <Link
                key={e.id}
                href={`/employees/${e.id}`}
                onClick={onClose}
                className="flex items-center gap-3 px-5 py-3 hover:bg-gray-50 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                  <span className="text-xs font-bold text-blue-700">
                    {e.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{e.name}</p>
                  <p className="text-xs text-gray-500 truncate">{dept ?? e.position ?? e.employee_id}</p>
                </div>
                {e.contract_end_date && (
                  <span className="text-xs text-gray-400 shrink-0">{e.contract_end_date}</span>
                )}
                {e.birth_day && !e.contract_end_date && (
                  <span className="text-xs text-gray-400 shrink-0">{e.birth_day.slice(5)}</span>
                )}
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function EmployeeClient({ employees, departments, nextEmployeeId, endingContracts, birthdaysThisMonth, newHiresThisMonth }: Props) {
  const [modal, setModal] = useState<AlertModal>(null)

  const departmentOptions = useMemo(() => {
    const seen = new Set<string>()
    for (const d of departments) seen.add(d.name)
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
      { header: "Hired",        key: "date_hired" },
      { header: "Contract End", key: "contract_end_date" },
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

  const modalData = {
    contracts: { title: `Contracts Ending Soon (${endingContracts.length})`,   list: endingContracts },
    birthdays:  { title: `Birthdays This Month (${birthdaysThisMonth.length})`, list: birthdaysThisMonth },
    newhires:   { title: `New Hires This Month (${newHiresThisMonth.length})`,  list: newHiresThisMonth },
  } as const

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
          <Button onClick={() => { redirect('employees/upload') }}><Upload /> Bulk Upload</Button>
          <AddEmployeeDialog departments={departments} nextEmployeeId={nextEmployeeId} />
        </div>
      </div>

      {/* Alert KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <AlertCard
          icon={AlertTriangle}
          count={endingContracts.length}
          label="Ending Contracts"
          sublabel="Within next 30 days"
          colorClass="text-amber-600"
          onClick={() => setModal('contracts')}
        />
        <AlertCard
          icon={Cake}
          count={birthdaysThisMonth.length}
          label="Birthdays This Month"
          sublabel={new Date().toLocaleString('en-PH', { month: 'long', year: 'numeric' })}
          colorClass="text-purple-600"
          onClick={() => setModal('birthdays')}
        />
        <AlertCard
          icon={UserPlus}
          count={newHiresThisMonth.length}
          label="New Hires This Month"
          sublabel="Recently onboarded"
          colorClass="text-emerald-600"
          onClick={() => setModal('newhires')}
        />
      </div>

      {/* Data table */}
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

      {/* Employee list modals */}
      {modal && (
        <EmployeeListModal
          title={modalData[modal].title}
          employees={modalData[modal].list as EmployeeRow[]}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}
