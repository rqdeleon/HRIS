"use client"

import React from "react"
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  useReactTable,
  FilterFn,
} from "@tanstack/react-table"
import { Search, X, ChevronLeft, ChevronRight } from "lucide-react"

import  {DataTableFacetedFilter} from "./faceted-filter"
import { DataTableExport } from "./export"

// ─── Types ───────────────────────────────────────────────────
export interface FacetFilterOption {
  value: string
  label: string
  icon?: React.ComponentType<{ className?: string }>
}

export interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  /** Search across one or more string fields by accessor key */
  searchKeys: { key: string; label: string }[]
  /** Optional faceted filter on a single column */
  facetFilter?: {
    column: string
    label: string
    options: FacetFilterOption[]
  }
  /** Export config: title shown in PDF header */
  exportConfig?: {
    filename: string
    title: string
    /** Keys to include in export, in order */
    columns: { header: string; key: string }[]
  }
  pageSize?: number
  /** Columns hidden on mount (column id → false). Useful for filter-only columns. */
  initialColumnVisibility?: VisibilityState
  /** Sort state applied on mount */
  initialSorting?: SortingState
}

// ─── Custom global filter function ───────────────────────────
// Searches across multiple string columns including nested objects.
// Falls back gracefully when a key doesn't exist on a row.
const multiKeyFilter: FilterFn<any> = (row, _columnId, filterValue: string) => {
  if (!filterValue) return true
  const query = filterValue.toLowerCase()

  // We attach searchKeys via meta — see table definition below
  const keys: string[] = (row.original as Record<string, unknown>)['__searchKeys__'] as string[] ?? []

  for (const key of keys) {
    const val = (row.original as Record<string, unknown>)[key]
    if (typeof val === 'string' && val.toLowerCase().includes(query)) return true
    // Handle nested objects like employees: { name, email }
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      for (const nested of Object.values(val as Record<string, unknown>)) {
        if (typeof nested === 'string' && nested.toLowerCase().includes(query)) return true
      }
    }
  }
  return false
}
multiKeyFilter.autoRemove = (val: unknown) => !val

// ─── Component ───────────────────────────────────────────────
export function DataTable<TData, TValue>({
  columns,
  data,
  searchKeys,
  facetFilter,
  exportConfig,
  pageSize = 10,
  initialColumnVisibility,
  initialSorting,
}: DataTableProps<TData, TValue>) {
  const [globalFilter, setGlobalFilter] = React.useState("")
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [sorting, setSorting] = React.useState<SortingState>(initialSorting ?? [])
  const [rowSelection, setRowSelection] = React.useState({})
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>(initialColumnVisibility ?? {})

  // Inject searchKeys into each row so our custom filterFn can find them
  const dataWithMeta = React.useMemo(
    () =>
      data.map((row) => ({
        ...row,
        __searchKeys__: searchKeys.map((k) => k.key),
      })) as TData[],
    [data, searchKeys]
  )

  const table = useReactTable<TData>({
    data: dataWithMeta,
    columns,
    filterFns: { multiKey: multiKeyFilter },
    globalFilterFn: multiKeyFilter,
    state: {
      sorting,
      columnFilters,
      rowSelection,
      columnVisibility,
      globalFilter,
    },
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    initialState: {
      pagination: { pageSize },
    },
  })

  const isFiltered = globalFilter.length > 0 || columnFilters.length > 0

  return (
    <div className="space-y-4">
      {/* ── Toolbar ─────────────────────────────────────────── */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Global search across all searchKeys */}
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            placeholder={`Search by ${searchKeys.map((k) => k.label).join(' or ')}…`}
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="w-full h-9 rounded-md border border-input bg-background pl-8 pr-3 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          />
        </div>

        {/* Faceted filter */}
        {facetFilter && table.getColumn(facetFilter.column) && (
          <DataTableFacetedFilter
            column={table.getColumn(facetFilter.column)!}
            title={facetFilter.label}
            options={facetFilter.options}
          />
        )}

        {/* Reset filters */}
        {isFiltered && (
          <button
            onClick={() => {
              setGlobalFilter("")
              table.resetColumnFilters()
            }}
            className="flex items-center gap-1.5 h-9 px-3 rounded-md border border-input bg-background text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <X className="h-4 w-4" />
            Reset
          </button>
        )}

        {/* Export PDF */}
        {exportConfig && (
          <div className="ml-auto">
            <DataTableExport
              data={table.getFilteredRowModel().rows.map((r) => r.original as TData)}
              filename={exportConfig.filename}
              title={exportConfig.title}
              columns={exportConfig.columns}
            />
          </div>
        )}
      </div>

      {/* ── Table ───────────────────────────────────────────── */}
      <div className="rounded-md border overflow">
        <table className="w-full caption-bottom text-sm">
          <thead className="bg-muted/50">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b">
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className="h-10 px-4 text-left align-middle font-medium text-muted-foreground"
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  data-state={row.getIsSelected() ? "selected" : undefined}
                  className="border-b transition-colors hover:bg-muted/30 data-[state=selected]:bg-muted"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={columns.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  No results found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── Pagination ──────────────────────────────────────── */}
      <div className="flex items-center justify-between px-1">
        <p className="text-sm text-muted-foreground">
          {table.getFilteredSelectedRowModel().rows.length > 0
            ? `${table.getFilteredSelectedRowModel().rows.length} of `
            : ""}
          {table.getFilteredRowModel().rows.length} row(s)
          {table.getFilteredSelectedRowModel().rows.length > 0 ? " selected" : ""}
        </p>

        <div className="flex items-center gap-2">
          {/* Page info */}
          <span className="text-sm text-muted-foreground">
            Page {table.getState().pagination.pageIndex + 1} of{" "}
            {table.getPageCount()}
          </span>
          <button
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-input bg-background text-sm hover:bg-accent disabled:opacity-50 disabled:pointer-events-none transition-colors"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-input bg-background text-sm hover:bg-accent disabled:opacity-50 disabled:pointer-events-none transition-colors"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
