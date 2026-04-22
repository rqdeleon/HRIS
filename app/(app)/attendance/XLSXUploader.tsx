'use client'

import { useState, useRef, useCallback } from 'react'
import {
  Upload, FileSpreadsheet, Download, CheckCircle2, AlertCircle,
  AlertTriangle, Loader2, X, ChevronDown, ChevronUp, HelpCircle,
  Info, Users, Calendar, Clock, Eye, Trash2
} from 'lucide-react'
import { analyzeXLSXFile, parseXLSXFile, XLSXAnalysis, XLSXParseResult } from '@/lib/xlsx-parser'
import { insertAttendanceRecords } from './actions'
import { EmployeeRow, ShiftRow } from '@/types'
import { useRouter } from 'next/navigation'
import { formatHours } from '@/lib/payroll'
import { formatTardiness } from '@/lib/shifts'

interface Props {
  employees: (Pick<EmployeeRow, 'id' | 'name' | 'email' | 'hourly_rate'> & {
    employee_id?: string
  })[]
  shifts: ShiftRow[]
}

type Step =
  | 'idle'
  | 'analyzing'
  | 'analysis_done'
  | 'parsing'
  | 'preview'
  | 'uploading'
  | 'done'

// ─── Severity badge ───────────────────────────────────────────
function Severity({ level }: { level: 'error' | 'warning' | 'info' }) {
  const map = {
    error:   'bg-red-100 text-red-700 border-red-200',
    warning: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    info:    'bg-blue-50 text-blue-700 border-blue-100',
  }
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium border ${map[level]}`}>
      {level}
    </span>
  )
}

// ─── Analysis Panel ───────────────────────────────────────────
function AnalysisPanel({
  analysis,
  fileName,
  onProceed,
  onCancel,
}: {
  analysis: XLSXAnalysis
  fileName: string
  onProceed: () => void
  onCancel: () => void
}) {
  const [showIssues, setShowIssues] = useState(true)
  const [showEmployees, setShowEmployees] = useState(true)

  return (
    <div className="space-y-4">
      {/* File summary */}
      <div className="flex items-center gap-3 bg-gray-50 rounded-lg px-4 py-3">
        <FileSpreadsheet className="w-5 h-5 text-blue-500 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">{fileName}</p>
          <p className="text-xs text-gray-500">
            Format: <span className="font-medium">{analysis.format === 'esj_daily_time_record' ? 'ESJ Daily Time Record' : analysis.format}</span>
            {' · '}Sheet: <span className="font-medium">{analysis.sheetName}</span>
            {' · '}{analysis.dataRows} data rows
          </p>
        </div>
        {analysis.canProceed
          ? <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
          : <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />}
      </div>

      {/* Report period */}
      {(analysis.reportPeriod.start || analysis.reportPeriod.end) && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-100 rounded-lg px-4 py-3">
          <Calendar className="w-4 h-4 text-blue-500 flex-shrink-0" />
          <p className="text-sm text-blue-800">
            Report period: <span className="font-semibold">{analysis.reportPeriod.start}</span>
            {' to '}
            <span className="font-semibold">{analysis.reportPeriod.end}</span>
          </p>
        </div>
      )}

      {/* Clarification questions */}
      {analysis.requiresClarification && analysis.clarificationQuestions.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <HelpCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <p className="text-sm font-semibold text-amber-800">Clarification needed before proceeding</p>
          </div>
          <ul className="space-y-1.5">
            {analysis.clarificationQuestions.map((q, i) => (
              <li key={i} className="text-sm text-amber-700 flex items-start gap-2">
                <span className="mt-0.5 text-amber-400 flex-shrink-0">Q{i + 1}.</span>
                {q}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Detected employees */}
      <div className="border border-gray-200 rounded-lg overflow-hidden">
        <button
          onClick={() => setShowEmployees((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-gray-500" />
            <span className="text-sm font-medium text-gray-700">
              {analysis.employeesDetected.length} Employee{analysis.employeesDetected.length !== 1 ? 's' : ''} Detected
            </span>
          </div>
          {showEmployees ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>
        {showEmployees && (
          <div className="divide-y divide-gray-100">
            {analysis.employeesDetected.map((emp, i) => (
              <div key={i} className="px-4 py-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-semibold text-blue-700">
                    {emp.normalizedName.split(/[\s,]+/).map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">
                    {emp.normalizedName}
                    {emp.rawName !== emp.normalizedName && (
                      <span className="ml-2 text-xs text-yellow-600 font-normal">
                        (raw: "{emp.rawName}")
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-gray-500">
                    ID: <span className="font-mono">{emp.rawId}</span>
                    {' · '}{emp.dateCount} dates · {emp.recordsWithData} records with data
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Issues & warnings */}
      {(analysis.issues.length > 0 || analysis.warnings.length > 0) && (
        <div className="border border-gray-200 rounded-lg overflow-hidden">
          <button
            onClick={() => setShowIssues((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-500" />
              <span className="text-sm font-medium text-gray-700">
                {analysis.issues.length} Issue{analysis.issues.length !== 1 ? 's' : ''}
                {analysis.warnings.length > 0 && ` · ${analysis.warnings.length} Warning${analysis.warnings.length !== 1 ? 's' : ''}`}
              </span>
            </div>
            {showIssues ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
          </button>
          {showIssues && (
            <div className="p-4 space-y-2 max-h-48 overflow-y-auto">
              {analysis.issues.map((issue, i) => (
                <div key={i} className="flex items-start gap-2 text-xs">
                  <Severity level={issue.severity} />
                  <span className="text-gray-600">{issue.message}</span>
                </div>
              ))}
              {analysis.warnings.slice(0, 10).map((w, i) => (
                <div key={i} className="flex items-start gap-2 text-xs">
                  <Severity level="warning" />
                  <span className="text-gray-600">{w.message}</span>
                </div>
              ))}
              {analysis.warnings.length > 10 && (
                <p className="text-xs text-gray-400 pl-2">…and {analysis.warnings.length - 10} more warnings</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Data cleaning note */}
      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
        <div className="flex items-start gap-2">
          <Info className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-blue-700 space-y-1">
            <p className="font-semibold">Auto-clean will be applied:</p>
            <ul className="space-y-0.5 ml-2">
              <li>✓ Strip leading commas/spaces from employee names</li>
              <li>✓ Normalize "DD-Mon" dates using report period year ({analysis.reportPeriod.start?.split('/')[2] ?? new Date().getFullYear()})</li>
              <li>✓ Convert 12-hour AM/PM times to 24-hour format</li>
              <li>✓ Skip weekend rows with no time data</li>
              <li>✓ Skip rows where employee is not found in HRIS</li>
              <li>✓ Auto-assign shifts and compute tardiness</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button onClick={onCancel} className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors">
          Cancel
        </button>
        <button
          onClick={onProceed}
          disabled={!analysis.canProceed}
          className="flex-1 bg-blue-600 text-white text-sm font-medium py-2 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {analysis.canProceed ? 'Proceed with Auto-Clean & Parse →' : 'Cannot proceed — see issues above'}
        </button>
      </div>
    </div>
  )
}

// ─── Preview Panel ────────────────────────────────────────────
function PreviewPanel({
  result,
  fileName,
  onImport,
  onCancel,
  loading,
}: {
  result: XLSXParseResult
  fileName: string
  onImport: () => void
  onCancel: () => void
  loading: boolean
}) {
  const [activeTab, setActiveTab] = useState<'valid' | 'skipped' | 'unknown'>('valid')
  const [showAll, setShowAll] = useState(false)
  const { valid, skipped, unknownEmployees, summary } = result
  const display = showAll ? valid : valid.slice(0, 12)

  return (
    <div className="space-y-4">
      {/* Summary pills */}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setActiveTab('valid')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${activeTab === 'valid' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'}`}>
          <CheckCircle2 className="w-3.5 h-3.5" />
          {summary.validRecords} valid records
        </button>
        <button onClick={() => setActiveTab('skipped')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${activeTab === 'skipped' ? 'bg-yellow-500 text-white border-yellow-500' : 'bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100'}`}>
          <AlertTriangle className="w-3.5 h-3.5" />
          {summary.skippedRows} skipped
        </button>
        {unknownEmployees.length > 0 && (
          <button onClick={() => setActiveTab('unknown')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${activeTab === 'unknown' ? 'bg-red-600 text-white border-red-600' : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'}`}>
            <AlertCircle className="w-3.5 h-3.5" />
            {unknownEmployees.length} unknown employee{unknownEmployees.length !== 1 ? 's' : ''}
          </button>
        )}
        {summary.missingTimeOut > 0 && (
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-orange-50 text-orange-700 border border-orange-200">
            <Clock className="w-3.5 h-3.5" />
            {summary.missingTimeOut} missing time-out
          </span>
        )}
        {summary.weekendRecords > 0 && (
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200">
            <Calendar className="w-3.5 h-3.5" />
            {summary.weekendRecords} weekend records
          </span>
        )}
      </div>

      {/* Tab content */}
      {activeTab === 'valid' && valid.length > 0 && (
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
            Preview — {valid.length} records to import
          </p>
          <div className="border border-gray-100 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium text-gray-500">Employee</th>
                    <th className="text-left px-3 py-2 font-medium text-gray-500">Date</th>
                    <th className="text-left px-3 py-2 font-medium text-gray-500">Time In</th>
                    <th className="text-left px-3 py-2 font-medium text-gray-500">Time Out</th>
                    <th className="text-right px-3 py-2 font-medium text-gray-500">Hours</th>
                    <th className="text-left px-3 py-2 font-medium text-gray-500">Shift</th>
                    <th className="text-right px-3 py-2 font-medium text-gray-500">Tardiness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 bg-white">
                  {display.map((rec, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 font-medium text-gray-900 max-w-[140px] truncate">{rec.employee_name}</td>
                      <td className="px-3 py-2 text-gray-600 font-mono">{rec.date}</td>
                      <td className="px-3 py-2 text-gray-600 font-mono">{rec.time_in.slice(0, 5)}</td>
                      <td className="px-3 py-2 font-mono">
                        {rec.time_out
                          ? <span className="text-gray-600">{rec.time_out.slice(0, 5)}</span>
                          : <span className="text-yellow-600 font-sans">Missing</span>}
                      </td>
                      <td className="px-3 py-2 text-right font-medium">
                        <span className={rec.hours_worked > 8 ? 'text-orange-600' : 'text-gray-900'}>
                          {formatHours(rec.hours_worked)}
                          {rec.hours_worked > 8 && ' (OT)'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {rec.shift_name
                          ? <span className="bg-blue-50 text-blue-700 border border-blue-100 px-1.5 py-0.5 rounded font-medium">{rec.shift_name}</span>
                          : <span className="text-gray-400">—</span>}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {rec.tardiness_minutes > 0
                          ? <span className="text-red-600 font-semibold">−{rec.tardiness_minutes} min</span>
                          : <span className="text-emerald-600">✓ On time</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {valid.length > 12 && (
              <div className="px-3 py-2 bg-gray-50 text-xs text-center">
                <button onClick={() => setShowAll((v) => !v)} className="text-blue-600 hover:underline">
                  {showAll ? '▲ Show less' : `▼ Show all ${valid.length} records`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'skipped' && (
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Skipped rows</p>
          {skipped.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">No rows were skipped</p>
          ) : (
            <div className="border border-gray-100 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium text-gray-500">Row</th>
                    <th className="text-left px-3 py-2 font-medium text-gray-500">Reason</th>
                    <th className="text-left px-3 py-2 font-medium text-gray-500">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 bg-white">
                  {skipped.slice(0, 20).map((s, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 text-gray-500 font-mono">{s.row}</td>
                      <td className="px-3 py-2 text-yellow-700">{s.reason}</td>
                      <td className="px-3 py-2 text-gray-500">{JSON.stringify(s.data)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'unknown' && (
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Employees not found in HRIS</p>
          <div className="bg-red-50 border border-red-100 rounded-lg p-4 space-y-2">
            {unknownEmployees.map((emp, i) => (
              <div key={i} className="text-sm">
                <span className="font-semibold text-red-800">"{emp.normalizedName}"</span>
                <span className="text-red-600"> (ID: {emp.rawId}) — {emp.recordCount} record{emp.recordCount !== 1 ? 's' : ''} will be skipped</span>
              </div>
            ))}
            <p className="text-xs text-red-500 mt-2">
              💡 To include these employees: add them to HRIS with the matching employee ID or name, then re-upload.
            </p>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <button onClick={onCancel} disabled={loading}
          className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50">
          Cancel
        </button>
        <button
          onClick={onImport}
          disabled={loading || valid.length === 0}
          className="flex-1 bg-emerald-600 text-white text-sm font-medium py-2 px-4 rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          {loading ? 'Saving…' : `Proceed with ${valid.length} Clean Record${valid.length !== 1 ? 's' : ''}`}
        </button>
      </div>
    </div>
  )
}

// ─── Main XLSXUploader component ─────────────────────────────
export function XLSXUploader({ employees, shifts }: Props) {
  const [step, setStep]             = useState<Step>('idle')
  const [file, setFile]             = useState<File | null>(null)
  const [dragOver, setDragOver]     = useState(false)
  const [analysis, setAnalysis]     = useState<XLSXAnalysis | null>(null)
  const [parseResult, setParseResult] = useState<XLSXParseResult | null>(null)
  const [uploadResult, setUploadResult] = useState<{ inserted: number } | null>(null)
  const [error, setError]           = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  const handleFile = useCallback(async (f: File) => {
    const ext = f.name.split('.').pop()?.toLowerCase()
    if (!['xls', 'xlsx', 'xlsm'].includes(ext ?? '')) {
      setError('Please upload an Excel file (.xls, .xlsx, or .xlsm)')
      return
    }

    setFile(f)
    setError(null)
    setAnalysis(null)
    setParseResult(null)
    setStep('analyzing')

    try {
      const result = await analyzeXLSXFile(f)
      setAnalysis(result)
      setStep('analysis_done')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to analyze file')
      setStep('idle')
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }, [handleFile])

  const handleProceedToParse = async () => {
    if (!file || !analysis) return
    setStep('parsing')
    setError(null)

    try {
      const result = await parseXLSXFile(file, analysis, employees as EmployeeRow[], shifts)
      setParseResult(result)
      setStep('preview')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to parse file')
      setStep('analysis_done')
    }
  }

  const handleImport = async () => {
    if (!parseResult || parseResult.valid.length === 0) return
    setStep('uploading')

    const result = await insertAttendanceRecords(parseResult.valid)
    if (result.error) {
      setError(result.error)
      setStep('preview')
      return
    }

    setUploadResult({ inserted: result.inserted ?? 0 })
    setStep('done')
    router.refresh()
  }

  const handleReset = () => {
    setStep('idle')
    setFile(null)
    setAnalysis(null)
    setParseResult(null)
    setUploadResult(null)
    setError(null)
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-gray-900">Upload Biometric XLSX</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Accepts biometric device exports (.xls, .xlsx) — analyzes structure before processing
          </p>
        </div>
        {file && step !== 'idle' && step !== 'done' && (
          <button onClick={handleReset} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-5">
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-start gap-2 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        {/* ── Idle: drop zone ── */}
        {step === 'idle' && (
          <div
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
              dragOver ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
            }`}
          >
            <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <FileSpreadsheet className="w-7 h-7 text-blue-600" />
            </div>
            <p className="text-sm font-medium text-gray-900">Drop your biometric export here</p>
            <p className="text-xs text-gray-500 mt-1">Supports .xls, .xlsx, .xlsm · Auto-detects format</p>
            <input ref={fileInputRef} type="file" accept=".xls,.xlsx,.xlsm" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }} className="hidden" />
          </div>
        )}

        {/* ── Analyzing ── */}
        {step === 'analyzing' && (
          <div className="flex items-center gap-3 p-6 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
            <div>
              <p className="text-sm font-medium">Analyzing structure of {file?.name}…</p>
              <p className="text-xs text-gray-400 mt-0.5">Detecting format, columns, employee blocks, and data quality issues</p>
            </div>
          </div>
        )}

        {/* ── Analysis done ── */}
        {step === 'analysis_done' && analysis && (
          <AnalysisPanel
            analysis={analysis}
            fileName={file?.name ?? ''}
            onProceed={handleProceedToParse}
            onCancel={handleReset}
          />
        )}

        {/* ── Parsing ── */}
        {step === 'parsing' && (
          <div className="flex items-center gap-3 p-6 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
            <div>
              <p className="text-sm font-medium">Parsing and transforming records…</p>
              <p className="text-xs text-gray-400 mt-0.5">Matching employees, computing shifts and tardiness</p>
            </div>
          </div>
        )}

        {/* ── Preview ── */}
        {step === 'preview' && parseResult && (
          <PreviewPanel
            result={parseResult}
            fileName={file?.name ?? ''}
            onImport={handleImport}
            onCancel={handleReset}
            loading={false}
          />
        )}

        {/* ── Uploading ── */}
        {step === 'uploading' && (
          <div className="flex items-center gap-3 p-6 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <p className="text-sm">Saving attendance records to database…</p>
          </div>
        )}

        {/* ── Done ── */}
        {step === 'done' && uploadResult && parseResult && (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-9 h-9 text-emerald-600" />
            </div>
            <p className="font-semibold text-gray-900 text-lg">Import Complete!</p>
            <p className="text-sm text-gray-500 mt-1">
              <span className="font-semibold text-emerald-700">{uploadResult.inserted}</span> records saved with shift assignments
            </p>
            <div className="mt-3 flex items-center justify-center gap-4 text-xs text-gray-400">
              {parseResult.summary.skippedRows > 0 && <span>{parseResult.summary.skippedRows} row(s) skipped</span>}
              {parseResult.summary.unknownEmployees > 0 && <span>{parseResult.summary.unknownEmployees} unknown employee(s)</span>}
              {parseResult.summary.weekendRecords > 0 && <span>{parseResult.summary.weekendRecords} weekend record(s) imported</span>}
            </div>
            <button onClick={handleReset} className="mt-5 text-sm text-blue-600 hover:underline">
              Upload another file
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
