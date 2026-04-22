"use client"

import { ColumnDef } from "@tanstack/react-table"
import { MoreHorizontal, Copy, Eye, Pencil, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { EmployeeRow } from "@/types"
import { SortableHeader } from "@/components/ui/data-table/sortable-header"
import { formatCurrency } from "@/lib/payroll"
import { deleteEmployee } from "../actions"

// ── Department badge palette ──────────────────────────────────
const DEPT_COLOURS: Record<string, string> = {
  engineering:  "bg-blue-50 text-blue-700 border-blue-200",
  hr:           "bg-purple-50 text-purple-700 border-purple-200",
  finance:      "bg-green-50 text-green-700 border-green-200",
  operations:   "bg-orange-50 text-orange-700 border-orange-200",
  marketing:    "bg-pink-50 text-pink-700 border-pink-200",
  sales:        "bg-yellow-50 text-yellow-700 border-yellow-200",
  it:           "bg-cyan-50 text-cyan-700 border-cyan-200",
  legal:        "bg-indigo-50 text-indigo-700 border-indigo-200",
  default:      "bg-gray-50 text-gray-700 border-gray-200",
}

export function DeptBadge({ dept }: { dept: string | null | undefined }) {
  if (!dept) return <span className="text-muted-foreground text-xs">Unassigned</span>
  const key = dept.toLowerCase().replace(/\s+/g, "")
  const cls = DEPT_COLOURS[key] ?? DEPT_COLOURS.default
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium border ${cls}`}>
      {dept}
    </span>
  )
}

// ── Row Actions ───────────────────────────────────────────────
function EmployeeActions({ employee }: { employee: EmployeeRow }) {
  const [open, setOpen]       = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const onCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copied`)
    setOpen(false)
  }

  const onDelete = async () => {
    setLoading(true)
    const result = await deleteEmployee(employee.id)
    if (result.error) toast.error(result.error)
    else { toast.success(`${employee.name} deleted`); router.refresh() }
    setLoading(false)
    setOpen(false)
    setConfirm(false)
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="h-8 w-8 flex items-center justify-center rounded-md hover:bg-muted transition-colors"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open && (
        <>
          <div className="fix inset-0 z-40" onClick={() => { setOpen(false); setConfirm(false) }} />
          <div className="absolute right-0 top-full mt-1 z-50 w-48 rounded-md border bg-popover shadow-md overflow-hidden">
            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Actions</div>
            <div className="h-px bg-border" />
            <button onClick={() => { router.push(`/employees/${employee.id}`); setOpen(false) }}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors">
              <Eye className="h-4 w-4" /> View Profile
            </button>
            <button onClick={() => { router.push(`/employees/${employee.id}`); setOpen(false) }}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors">
              <Pencil className="h-4 w-4" /> Edit Employee
            </button>
            <div className="h-px bg-border" />
            <button onClick={() => onCopy(employee.employee_id, "Employee ID")}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors">
              <Copy className="h-4 w-4" /> Copy Employee ID
            </button>
            {employee.email && (
                <button onClick={() => onCopy(employee.email!, "Email")}
                  className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors">
                  <Copy className="h-4 w-4" /> Copy Email
                </button>
              )}
              {employee.phone_number && (
                <button onClick={() => onCopy(employee.phone_number!, "Phone")}
                  className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors">
                  <Copy className="h-4 w-4" /> Copy Phone
                </button>
              )}
            <div className="h-px bg-border" />
            {confirm ? (
              <div className="px-3 py-2 space-y-1.5">
                <p className="text-xs text-destructive font-medium">Delete {employee.name}?</p>
                <div className="flex gap-1.5">
                  <button onClick={onDelete} disabled={loading}
                    className="flex-1 rounded bg-destructive text-destructive-foreground text-xs py-1 hover:opacity-90 disabled:opacity-50">
                    {loading ? "…" : "Delete"}
                  </button>
                  <button onClick={() => setConfirm(false)}
                    className="flex-1 rounded border text-xs py-1 hover:bg-muted">Cancel</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setConfirm(true)}
                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors">
                <Trash2 className="h-4 w-4" /> Delete Employee
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// ── Column definitions ────────────────────────────────────────
export const employeeColumns: ColumnDef<EmployeeRow>[] = [
  {
    accessorKey: "employee_id",
    header: ({ column }) => <SortableHeader column={column} label="ID" />,
    cell: ({ row }) => (
      <span className="text-xs font-mono text-muted-foreground tabular-nums">
        {row.original.employee_id}
      </span>
    ),
    sortingFn: "alphanumeric",
  },
  {
    accessorKey: "name",
    header: ({ column }) => <SortableHeader column={column} label="Employee" />,
    cell: ({ row }) => {
      const { name, email } = row.original
      const initials = name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
      return (
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-semibold text-blue-700">{initials}</span>
          </div>
          <div className="min-w-0">
            <p className="font-medium text-sm truncate">{name}</p>
            <p className="text-xs text-muted-foreground truncate">{email}</p>
          </div>
        </div>
      )
    },
    sortingFn: "alphanumeric",
  },
  {
    // Use department_name if available (from join), fall back to department text
    id: "department",
    accessorFn: (row) => (row as EmployeeRow & { departments?: { name: string } | null }).departments?.name ?? row.department ?? null,
    header: ({ column }) => <SortableHeader column={column} label="Department" />,
    cell: ({ row }) => {
      const deptName = (row.original as EmployeeRow & { departments?: { name: string } | null }).departments?.name ?? row.original.department
      return <DeptBadge dept={deptName} />
    },
    filterFn: (row, _id, filterValue: string[]) => {
      if (!filterValue?.length) return true
      const deptName = ((row.original as EmployeeRow & { departments?: { name: string } | null }).departments?.name ?? row.original.department ?? "").toLowerCase()
      return filterValue.some((v) => v.toLowerCase() === deptName)
    },
    sortingFn: "alphanumeric",
  },
  {
    accessorKey: "position",
    header: ({ column }) => <SortableHeader column={column} label="Position" />,
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">{row.original.position || "—"}</span>
    ),
    sortingFn: "alphanumeric",
  },
  {
    accessorKey: "hourly_rate",
    header: ({ column }) => <SortableHeader column={column} label="Rate/hr" className="justify-end w-full" />,
    cell: ({ row }) => (
      <p className="text-sm font-medium text-right tabular-nums">{formatCurrency(row.original.hourly_rate)}</p>
    ),
    sortingFn: "basic",
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => <SortableHeader column={column} label="Joined" />,
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground tabular-nums">
        {new Date(row.original.created_at).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" })}
      </span>
    ),
    sortingFn: "alphanumeric",
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) => <EmployeeActions employee={row.original} />,
    enableSorting: false,
  },
]
