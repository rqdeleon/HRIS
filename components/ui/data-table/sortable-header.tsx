"use client"

import { Column } from "@tanstack/react-table"
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react"
import { cn } from "@/lib/utils"

interface SortableHeaderProps<TData, TValue> {
  column: Column<TData, TValue>
  label: string
  className?: string
}

export function SortableHeader<TData, TValue>({
  column,
  label,
  className,
}: SortableHeaderProps<TData, TValue>) {
  const sorted = column.getIsSorted()

  return (
    <button
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "flex items-center gap-1.5 text-left font-medium text-muted-foreground hover:text-foreground transition-colors -ml-1 px-1 py-0.5 rounded hover:bg-muted/50",
        className
      )}
    >
      {label}
      {sorted === "asc" ? (
        <ArrowUp className="h-3.5 w-3.5 text-foreground" />
      ) : sorted === "desc" ? (
        <ArrowDown className="h-3.5 w-3.5 text-foreground" />
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
      )}
    </button>
  )
}
