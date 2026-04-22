'use client'

import { useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  Upload, FileSpreadsheet, Download, AlertCircle, CheckCircle2,
  XCircle, RefreshCw, ArrowLeft, Loader2, Info, Trash2,
  ChevronDown, ChevronUp, Eye
} from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'

import { EmployeeRow, DepartmentRow, BulkSyncSummary, BulkRowResult } from '@/types'
import { parseFile, normaliseRow, validateRows, detectChanges, generateTemplate, generateExport } from '@/lib/employees/bulk-utils'
import { applyBulkChanges } from './actions' 

// ─── Badge colours per change type ──────────────────────────
const CHANGE_BADGE: Record<string, { bg: string; text: string; label: string }> = {
  new:       { bg: 'bg-emerald-50', text: 'text-emerald-700',  label: 'NEW' },
  updated:   { bg: 'bg-amber-50',   text: 'text-amber-700',    label: 'UPDATED' },
  unchanged: { bg: 'bg-gray-50',    text: 'text-gray-500',     label: 'UNCHANGED' },
  error:     { bg: 'bg-red-50',     text: 'text-red-700',      label: 'ERROR' },
  deleted:   { bg: 'bg-red-50',     text: 'text-rose-700',     label: 'DELETED' },
}

// ─── Summary card ────────────────────────────────────────────
function SummaryCard({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div className={`rounded-lg border p-4 flex flex-col gap-1 ${color}`}>
      <span className="text-2xl font-bold tabular-nums">{count}</span>
      <span className="text-xs font-medium uppercase tracking-wide opacity-70">{label}</span>
    </div>
  )
}

// ─── Export toolbar ───────────────────────────────────────────
interface ExportToolbarProps {
  departments: DepartmentRow[]
  dbEmployees: (EmployeeRow & { departments?: { name: string } | null })[]
}

function ExportToolbar({ departments, dbEmployees }: ExportToolbarProps) {
  const [selectedDept, setSelectedDept] = useState('all')
  const [exporting, setExporting] = useState(false)

  const handleExport = async () => {
    setExporting(true)
    try {
      const filtered =
        selectedDept === 'all'
          ? dbEmployees
          : dbEmployees.filter((e) => e.department_id === selectedDept)

      const { generateExport } = await import('@/lib/employees/bulk-utils')
      const blob = generateExport(filtered)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `employees-${selectedDept === 'all' ? 'all' : departments.find(d=>d.id===selectedDept)?.name ?? selectedDept}-${new Date().toISOString().slice(0,10)}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Export downloaded')
    } catch {
      toast.error('Export failed')
    } finally {
      setExporting(false)
    }
  }

  const handleTemplate = () => {
    const blob = generateTemplate()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'employee-upload-template.xlsx'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Template downloaded')
  }

  return (
    <div className="flex flex-wrap items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-xl">
      <div className="flex items-center gap-2 text-sm text-blue-700 font-medium">
        <Download className="w-4 h-4" />
        Export Employees
      </div>
      <select
        value={selectedDept}
        onChange={(e) => setSelectedDept(e.target.value)}
        className="border border-blue-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
      >
        <option value="all">All Departments</option>
        {departments.map((d) => (
          <option key={d.id} value={d.id}>{d.name}</option>
        ))}
      </select>
      <button
        onClick={handleExport}
        disabled={exporting}
        className="flex items-center gap-2 bg-blue-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
      >
        {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
        Download XLSX
      </button>
      <div className="ml-auto">
        <button
          onClick={handleTemplate}
          className="flex items-center gap-2 border border-gray-300 bg-white text-gray-700 px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Download Template
        </button>
      </div>
    </div>
  )
}

// ─── Row preview item ─────────────────────────────────────────
function PreviewRow({ row, index, includeDeleted, onToggleDelete }: {
  row: BulkRowResult
  index: number
  includeDeleted: boolean
  onToggleDelete: (id: string, include: boolean) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const badge = CHANGE_BADGE[row.changeType]
  const isDeleted = row.changeType === 'deleted'

  return (
    <div className={`border-b last:border-b-0 ${row.changeType === 'error' ? 'bg-red-50/30' : row.changeType === 'new' ? 'bg-emerald-50/30' : row.changeType === 'updated' ? 'bg-amber-50/20' : ''}`}>
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Row number */}
        <span className="text-xs text-gray-400 tabular-nums w-8 flex-shrink-0">
          {isDeleted ? '—' : `#${row.rowIndex}`}
        </span>

        {/* Badge */}
        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-bold border w-20 justify-center flex-shrink-0 ${badge.bg} ${badge.text}`}>
          {badge.label}
        </span>

        {/* ID + Name */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-gray-500">{row.data.employee_id}</span>
            <span className="text-sm font-medium text-gray-900 truncate">{row.data.name}</span>
          </div>
          {row.data.department && (
            <span className="text-xs text-gray-400">{row.data.department}</span>
          )}
        </div>

        {/* Changed fields pill */}
        {row.changeType === 'updated' && row.changedFields && row.changedFields.length > 0 && (
          <div className="hidden sm:flex items-center gap-1 flex-wrap">
            {row.changedFields.slice(0, 3).map((f) => (
              <span key={f} className="bg-amber-100 text-amber-700 text-xs px-1.5 py-0.5 rounded font-mono">
                {f}
              </span>
            ))}
            {row.changedFields.length > 3 && (
              <span className="text-xs text-gray-400">+{row.changedFields.length - 3} more</span>
            )}
          </div>
        )}

        {/* Errors */}
        {row.changeType === 'error' && (
          <div className="flex items-center gap-1 text-red-600 text-xs">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate max-w-40">{row.errors[0]}</span>
            {row.errors.length > 1 && <span>+{row.errors.length - 1}</span>}
          </div>
        )}

        {/* Delete toggle for deleted rows */}
        {isDeleted && (
          <label className="flex items-center gap-1.5 text-xs text-rose-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeDeleted}
              onChange={(e) => onToggleDelete(row.existingId!, e.target.checked)}
              className="rounded border-gray-300 text-rose-600"
            />
            Delete
          </label>
        )}

        {/* Expand for error details */}
        {(row.changeType === 'error' && row.errors.length > 1) || (row.changeType === 'updated' && row.changedFields?.length) ? (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        ) : null}
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="px-12 pb-3 space-y-1">
          {row.changeType === 'error' && row.errors.map((e, i) => (
            <p key={i} className="text-xs text-red-600">• {e}</p>
          ))}
          {row.changeType === 'updated' && row.changedFields && (
            <div className="flex flex-wrap gap-1.5">
              <span className="text-xs text-gray-500">Changed fields:</span>
              {row.changedFields.map((f) => (
                <span key={f} className="bg-amber-100 text-amber-700 text-xs px-1.5 py-0.5 rounded font-mono">{f}</span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────
interface Props {
  dbEmployees: (EmployeeRow & { departments?: { name: string } | null })[]
  departments: DepartmentRow[]
}

type Step = 'upload' | 'preview' | 'applying' | 'done'

export function BulkUploadClient({ dbEmployees, departments }: Props) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [step, setStep]         = useState<Step>('upload')
  const [parsing, setParsing]   = useState(false)
  const [applying, setApplying] = useState(false)
  const [summary, setSummary]   = useState<BulkSyncSummary | null>(null)
  const [fileName, setFileName] = useState('')
  const [applyResult, setApplyResult] = useState<{ inserted: number; updated: number; deleted: number; errors: string[] } | null>(null)

  // Which deleted rows the user has checked to actually delete
  const [deleteSet, setDeleteSet] = useState<Set<string>>(new Set())

  // Filter for the preview table
  const [previewFilter, setPreviewFilter] = useState<'all' | 'new' | 'updated' | 'error' | 'deleted' | 'unchanged'>('all')

  const handleToggleDelete = useCallback((id: string, include: boolean) => {
    setDeleteSet((prev) => {
      const next = new Set(prev)
      include ? next.add(id) : next.delete(id)
      return next
    })
  }, [])

  // ── File drop / pick ──
  const handleFile = async (file: File) => {
    if (!file) return
    const valid = file.name.endsWith('.csv') || file.name.endsWith('.xlsx') || file.name.endsWith('.xls')
    if (!valid) {
      toast.error('Please upload a .csv or .xlsx file')
      return
    }

    setParsing(true)
    setFileName(file.name)

    try {
      const rawRows = await parseFile(file)
      const normRows = rawRows.map(normaliseRow)
      const validated = validateRows(normRows, departments.map((d) => d.name))
      const syncSummary = detectChanges(normRows, validated, dbEmployees, departments)
      setSummary(syncSummary)
      setStep('preview')
      setDeleteSet(new Set())
      setPreviewFilter('all')
    } catch (err) {
      toast.error('Failed to parse file. Check the format and try again.')
      console.error(err)
    } finally {
      setParsing(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }

  // ── Apply changes ──
  const handleApply = async () => {
    if (!summary) return
    setApplying(true)

    const toInsert  = summary.rows.filter((r) => r.changeType === 'new')
    const toUpdate  = summary.rows.filter((r) => r.changeType === 'updated')
    const toDelete  = summary.rows.filter((r) => r.changeType === 'deleted' && r.existingId && deleteSet.has(r.existingId))

    try {
      const result = await applyBulkChanges({ toInsert, toUpdate, toDelete, departments })
      setApplyResult(result)
      setStep('done')

      if (result.errors.length > 0) {
        toast.warning(`Applied with ${result.errors.length} error(s)`)
      } else {
        toast.success('Changes applied successfully!')
      }
    } catch {
      toast.error('Failed to apply changes')
    } finally {
      setApplying(false)
    }
  }

  const reset = () => {
    setStep('upload')
    setSummary(null)
    setApplyResult(null)
    setFileName('')
    setDeleteSet(new Set())
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // ── Filtered preview rows ──
  const visibleRows = summary?.rows.filter((r) =>
    previewFilter === 'all' ? true : r.changeType === previewFilter
  ) ?? []

  // ─────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div>
        <Link href="/employees" className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-3">
          <ArrowLeft className="w-4 h-4" /> Back to Employees
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">Bulk Upload / Sync Employees</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Download → edit → re-upload. Only changed fields will be updated.
        </p>
      </div>

      {/* Export toolbar (always visible) */}
      <ExportToolbar departments={departments} dbEmployees={dbEmployees} />

      {/* ── STEP: Upload ── */}
      {step === 'upload' && (
        <div className="space-y-4">
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            className="border-2 border-dashed border-gray-300 rounded-xl p-12 text-center hover:border-blue-400 hover:bg-blue-50/30 transition-colors cursor-pointer group"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={handleInputChange}
            />
            {parsing ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
                <p className="text-sm text-gray-600">Parsing file…</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <div className="w-14 h-14 bg-gray-100 group-hover:bg-blue-100 rounded-full flex items-center justify-center transition-colors">
                  <Upload className="w-7 h-7 text-gray-400 group-hover:text-blue-500 transition-colors" />
                </div>
                <div>
                  <p className="font-medium text-gray-700">Drop your file here, or click to browse</p>
                  <p className="text-sm text-gray-400 mt-1">Supports .csv and .xlsx files</p>
                </div>
                <p className="text-xs text-gray-400 mt-2 bg-gray-50 px-3 py-1.5 rounded-lg">
                  Required columns: <code className="font-mono">employee_id</code>, <code className="font-mono">name</code> · All other columns are optional
                </p>
              </div>
            )}
          </div>

          {/* Tips */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3">
            <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-amber-800 space-y-1">
              <p className="font-medium">How it works</p>
              <ul className="space-y-0.5 text-amber-700 list-disc list-inside">
                <li>The system matches rows by <code className="font-mono text-xs bg-amber-100 px-1 rounded">employee_id</code></li>
                <li>Only fields that are different from the database will be updated</li>
                <li>Employees missing from the upload can optionally be deleted (you'll confirm first)</li>
                <li>Download the template above to see the expected column format</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ── STEP: Preview ── */}
      {step === 'preview' && summary && (
        <div className="space-y-5">
          {/* File info + reset */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <FileSpreadsheet className="w-4 h-4 text-blue-500" />
              <span className="font-medium">{fileName}</span>
              <span className="text-gray-400">·</span>
              <span className="text-gray-400">{summary.rows.filter(r => r.changeType !== 'deleted').length} rows parsed</span>
            </div>
            <button
              onClick={reset}
              className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Upload different file
            </button>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <SummaryCard label="New"       count={summary.newCount}       color="border-emerald-200 text-emerald-800" />
            <SummaryCard label="Updated"   count={summary.updatedCount}   color="border-amber-200 text-amber-800" />
            <SummaryCard label="Unchanged" count={summary.unchangedCount} color="border-gray-200 text-gray-600" />
            <SummaryCard label="Errors"    count={summary.errorCount}     color="border-red-200 text-red-700" />
            <SummaryCard label="Deleted"   count={summary.deletedCount}   color="border-rose-200 text-rose-700" />
          </div>

          {/* Validation warning */}
          {summary.errorCount > 0 && (
            <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-red-700">
                <span className="font-medium">{summary.errorCount} row(s) have errors</span> and will be skipped.
                Fix them in your file and re-upload if needed.
              </div>
            </div>
          )}

          {/* Deleted rows notice */}
          {summary.deletedCount > 0 && (
            <div className="flex items-start gap-3 bg-rose-50 border border-rose-200 rounded-xl p-4">
              <Trash2 className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-rose-700">
                <span className="font-medium">{summary.deletedCount} employee(s)</span> are in the database but not in your upload.
                Check the box next to each one below if you want to delete them.
                <span className="font-medium"> Unchecked employees will be left untouched.</span>
              </div>
            </div>
          )}

          {/* Filter tabs */}
          <div className="flex gap-2 flex-wrap border-b border-gray-200 pb-1">
            {(['all', 'new', 'updated', 'error', 'deleted', 'unchanged'] as const).map((f) => {
              const counts: Record<string, number> = {
                all: summary.rows.length,
                new: summary.newCount,
                updated: summary.updatedCount,
                error: summary.errorCount,
                deleted: summary.deletedCount,
                unchanged: summary.unchangedCount,
              }
              return (
                <button
                  key={f}
                  onClick={() => setPreviewFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    previewFilter === f
                      ? 'bg-gray-900 text-white'
                      : 'text-gray-500 hover:bg-gray-100'
                  }`}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                  <span className={`ml-1.5 tabular-nums ${previewFilter === f ? 'text-gray-300' : 'text-gray-400'}`}>
                    {counts[f]}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Preview table */}
          <div className="rounded-xl border border-gray-200 overflow-hidden">
            <div className="bg-muted/40 px-4 py-2.5 border-b border-gray-200 flex items-center gap-2">
              <Eye className="w-3.5 h-3.5 text-gray-400" />
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Preview</span>
              <span className="text-xs text-gray-400 ml-1">· {visibleRows.length} rows</span>
            </div>
            <div className="max-h-[420px] overflow-y-auto">
              {visibleRows.length === 0 ? (
                <div className="py-10 text-center text-sm text-gray-400">No rows match this filter</div>
              ) : (
                visibleRows.map((row, idx) => (
                  <PreviewRow
                    key={idx}
                    row={row}
                    index={idx}
                    includeDeleted={!!(row.existingId && deleteSet.has(row.existingId))}
                    onToggleDelete={handleToggleDelete}
                  />
                ))
              )}
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={reset}
              className="border border-gray-300 text-gray-700 px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              disabled={applying || (summary.newCount === 0 && summary.updatedCount === 0 && deleteSet.size === 0)}
              className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {applying && <Loader2 className="w-4 h-4 animate-spin" />}
              {applying ? 'Applying…' : `Apply Changes (${summary.newCount + summary.updatedCount + deleteSet.size})`}
            </button>
            {summary.newCount === 0 && summary.updatedCount === 0 && deleteSet.size === 0 && !applying && (
              <p className="text-sm text-gray-400">Nothing to apply — no new, updated, or selected deletions.</p>
            )}
          </div>
        </div>
      )}

      {/* ── STEP: Done ── */}
      {step === 'done' && applyResult && (
        <div className="space-y-5">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 flex flex-col items-center gap-4 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-500" />
            <div>
              <h2 className="text-lg font-semibold text-emerald-900">Changes Applied!</h2>
              <p className="text-sm text-emerald-700 mt-1">
                {applyResult.inserted} inserted · {applyResult.updated} updated · {applyResult.deleted} deleted
              </p>
            </div>

            {applyResult.errors.length > 0 && (
              <div className="w-full bg-red-50 border border-red-200 rounded-lg p-3 text-left">
                <p className="text-xs font-semibold text-red-700 mb-2">{applyResult.errors.length} error(s):</p>
                {applyResult.errors.map((e, i) => (
                  <p key={i} className="text-xs text-red-600">• {e}</p>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <Link
              href="/employees"
              className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              View Employees
            </Link>
            <button
              onClick={reset}
              className="border border-gray-300 text-gray-700 px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Upload Another File
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
