"use client"

import * as React from "react"
import { CheckIcon, PlusCircleIcon } from "lucide-react"
import { Column } from "@tanstack/react-table"
import { cn } from "@/lib/utils"

interface FacetedFilterOption {
  label: string
  value: string
  icon?: React.ComponentType<{ className?: string }>
}

interface Props<TData, TValue> {
  column: Column<TData, TValue>
  title: string
  options: FacetedFilterOption[]
}

export function DataTableFacetedFilter<TData, TValue>({
  column,
  title,
  options,
}: Props<TData, TValue>) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const ref = React.useRef<HTMLDivElement>(null)

  // Bug fix from original: getFilterValue returns string[] or undefined, not a string
  const filterValue = column.getFilterValue() as string[] | undefined
  const selectedValues = new Set(filterValue ?? [])

  const facets = column.getFacetedUniqueValues()
  const filteredOptions = options.filter((o) =>
    o.label.toLowerCase().includes(search.toLowerCase())
  )

  // Close on outside click
  React.useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  const toggleValue = (value: string) => {
    const next = new Set(selectedValues)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    column.setFilterValue(next.size > 0 ? Array.from(next) : undefined)
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 h-9 px-3 rounded-md border border-dashed border-input bg-background text-sm hover:bg-accent hover:text-accent-foreground transition-colors"
      >
        <PlusCircleIcon className="h-4 w-4" />
        {title}
        {selectedValues.size > 0 && (
          <>
            <span className="mx-1 h-4 w-px bg-border" />
            <span className="rounded bg-muted px-1 py-0.5 text-xs font-medium">
              {selectedValues.size}
            </span>
          </>
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1 z-50 min-w-[180px] w-max max-w-xs rounded-md border bg-background shadow-md">
          {/* Search input */}
          <div className="p-2 border-b">
            <input
              placeholder={`Filter ${title}…`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 rounded border-0 bg-transparent px-2 text-sm placeholder:text-muted-foreground focus:outline-none"
            />
          </div>

          <div className="max-h-48 overflow-y-auto p-1">
            {filteredOptions.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">No results.</p>
            )}
            {filteredOptions.map((option) => {
              const isSelected = selectedValues.has(option.value)
              return (
                <button
                  key={option.value}
                  onClick={() => toggleValue(option.value)}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
                >
                  <div
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-sm border border-primary flex-shrink-0",
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : "opacity-50 [&>svg]:invisible"
                    )}
                  >
                    <CheckIcon className="h-3 w-3" />
                  </div>
                  {option.icon && <option.icon className="h-4 w-4 text-muted-foreground" />}
                  <span className="flex-1 text-left">{option.label}</span>
                  {facets?.get(option.value) != null && (
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                      {facets.get(option.value)}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {selectedValues.size > 0 && (
            <>
              <div className="border-t" />
              <div className="p-1">
                <button
                  onClick={() => column.setFilterValue(undefined)}
                  className="flex w-full items-center justify-center rounded-sm px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                >
                  Clear filters
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
