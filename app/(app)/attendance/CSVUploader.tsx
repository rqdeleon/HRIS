'use client'

import { useState, useRef, useCallback } from 'react'
import { Upload, FileText, Download, CheckCircle2, AlertCircle, AlertTriangle, Loader2, X, Clock } from 'lucide-react'
import { parseAttendanceCSV, generateSampleCSV } from '@/lib/csv-parser'
import { insertAttendanceRecords } from './actions'
import { EmployeeRow, ShiftRow, CSVParseResult } from '@/types'
import { useRouter } from 'next/navigation'
import { formatHours } from '@/lib/payroll'
import { formatTardiness } from '@/lib/shifts'

interface Props {
  employees: Pick<EmployeeRow, 'id' | 'name' | 'email' | 'hourly_rate'>[]
  shifts: ShiftRow[]
}

type UploadStep = 'idle' | 'parsing' | 'preview' | 'uploading' | 'done'

export function CSVUploader({ employees, shifts }: Props) {
  const [step, setStep]               = useState<UploadStep>('idle')
  const [parseResult, setParseResult] = useState<CSVParseResult | null>(null)
  const [fileName, setFileName]       = useState<string>('')
  const [uploadResult, setUploadResult] = useState<{ inserted: number } | null>(null)
  const [dragOver, setDragOver]       = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.endsWith('.csv')) {
      alert('Please upload a .csv file')
      return
    }
    setFileName(file.name)
    setStep('parsing')
    setParseResult(null)

    const result = await parseAttendanceCSV(file, employees as EmployeeRow[], shifts)
    setParseResult(result)
    setStep('preview')
  }, [employees, shifts])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  const handleImport = async () => {
    if (!parseResult?.valid.length) return
    setStep('uploading')
    const result = await insertAttendanceRecords(parseResult.valid)
    if (result.error) {
      alert(`Import failed: ${result.error}`)
      setStep('preview')
      return
    }
    setUploadResult({ inserted: result.inserted ?? 0 })
    setStep('done')
    router.refresh()
  }

  const handleReset = () => {
    setStep('idle')
    setParseResult(null)
    setFileName('')
    setUploadResult(null)
  }

  const downloadSample = () => {
    const csv = generateSampleCSV()
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = 'attendance_sample.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  // Stats for the preview summary
  const tardyCount  = parseResult?.valid.filter((r) => r.tardiness_minutes > 0).length ?? 0
  const totalTardy  = parseResult?.valid.reduce((s, r) => s + r.tardiness_minutes, 0) ?? 0
  const noShiftCount = parseResult?.valid.filter((r) => !r.shift_id).length ?? 0

  return (
    <div className="bg-white rounded-xl border border-gray-200">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-gray-900">Upload Attendance CSV</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Format: employee_email, date, time_in, time_out
            {shifts.length > 0 && ` · ${shifts.length} shift${shifts.length !== 1 ? 's' : ''} configured`}
          </p>
        </div>
        <button
          onClick={downloadSample}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Sample CSV
        </button>
      </div>

      <div className="p-5">
        {/* Idle: Drop Zone */}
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
            <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-3">
              <Upload className="w-6 h-6 text-blue-600" />
            </div>
            <p className="text-sm font-medium text-gray-900">Drop your CSV here or click to browse</p>
            <p className="text-xs text-gray-400 mt-1">
              Supports .csv only · Shift & tardiness computed automatically
            </p>
            <input ref={fileInputRef} type="file" accept=".csv" onChange={handleFileInput} className="hidden" />
          </div>
        )}

        {/* Parsing */}
        {step === 'parsing' && (
          <div className="flex items-center gap-3 p-6 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
            <span className="text-sm">Parsing {fileName} and computing shifts...</span>
          </div>
        )}

        {/* Preview */}
        {step === 'preview' && parseResult && (
          <div className="space-y-4">
            {/* File summary bar */}
            <div className="flex items-center gap-3 bg-gray-50 rounded-lg px-4 py-3">
              <FileText className="w-5 h-5 text-gray-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{fileName}</p>
                <p className="text-xs text-gray-500">
                  {parseResult.valid.length} valid
                  {parseResult.errors.length > 0 && ` · ${parseResult.errors.length} errors`}
                  {parseResult.warnings.length > 0 && ` · ${parseResult.warnings.length} warnings`}
                </p>
              </div>
              <button onClick={handleReset} className="text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tardiness summary pill */}
            {parseResult.valid.length > 0 && (
              <div className="flex items-center gap-3 flex-wrap">
                {tardyCount > 0 && (
                  <div className="flex items-center gap-1.5 bg-red-50 border border-red-100 text-red-700 text-xs font-medium px-3 py-1.5 rounded-full">
                    <Clock className="w-3.5 h-3.5" />
                    {tardyCount} late arrival{tardyCount !== 1 ? 's' : ''} · {totalTardy} total minutes
                  </div>
                )}
                {noShiftCount > 0 && (
                  <div className="flex items-center gap-1.5 bg-yellow-50 border border-yellow-100 text-yellow-700 text-xs font-medium px-3 py-1.5 rounded-full">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {noShiftCount} record{noShiftCount !== 1 ? 's' : ''} with no shift matched
                  </div>
                )}
                {tardyCount === 0 && noShiftCount === 0 && (
                  <div className="flex items-center gap-1.5 bg-green-50 border border-green-100 text-green-700 text-xs font-medium px-3 py-1.5 rounded-full">
                    ✓ All employees on time · All shifts assigned
                  </div>
                )}
              </div>
            )}

            {/* Errors */}
            {parseResult.errors.length > 0 && (
              <div className="bg-red-50 border border-red-100 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <p className="text-sm font-medium text-red-700">{parseResult.errors.length} Error(s)</p>
                </div>
                <ul className="space-y-1">
                  {parseResult.errors.slice(0, 5).map((err, i) => (
                    <li key={i} className="text-xs text-red-600">
                      Row {err.row}{err.field ? ` [${err.field}]` : ''}: {err.message}
                    </li>
                  ))}
                  {parseResult.errors.length > 5 && (
                    <li className="text-xs text-red-400">...and {parseResult.errors.length - 5} more</li>
                  )}
                </ul>
              </div>
            )}

            {/* Warnings */}
            {parseResult.warnings.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-100 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-4 h-4 text-yellow-600 flex-shrink-0" />
                  <p className="text-sm font-medium text-yellow-700">{parseResult.warnings.length} Warning(s)</p>
                </div>
                <ul className="space-y-1">
                  {parseResult.warnings.map((w, i) => (
                    <li key={i} className="text-xs text-yellow-700">Row {w.row}: {w.message}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Records preview table */}
            {parseResult.valid.length > 0 ? (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">
                  Preview ({parseResult.valid.length} records to import)
                </p>
                <div className="border border-gray-100 rounded-lg overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left px-3 py-2 font-medium text-gray-500">Employee</th>
                        <th className="text-left px-3 py-2 font-medium text-gray-500">Date</th>
                        <th className="text-left px-3 py-2 font-medium text-gray-500">In / Out</th>
                        <th className="text-right px-3 py-2 font-medium text-gray-500">Hours</th>
                        <th className="text-left px-3 py-2 font-medium text-gray-500">Shift</th>
                        <th className="text-right px-3 py-2 font-medium text-gray-500">Tardiness</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {parseResult.valid.slice(0, 10).map((rec, i) => (
                        <tr key={i} className="bg-white">
                          <td className="px-3 py-2 text-gray-700 font-medium">{rec.employee_name}</td>
                          <td className="px-3 py-2 text-gray-500">{rec.date}</td>
                          <td className="px-3 py-2 text-gray-500 font-mono">
                            {rec.time_in.slice(0,5)} → {rec.time_out.slice(0,5)}
                          </td>
                          <td className="px-3 py-2 text-right font-medium text-gray-700">
                            {formatHours(rec.hours_worked)}
                          </td>
                          <td className="px-3 py-2">
                            {rec.shift_name ? (
                              <span className="bg-blue-50 text-blue-700 border border-blue-100 px-1.5 py-0.5 rounded text-xs font-medium">
                                {rec.shift_name}
                              </span>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {rec.tardiness_minutes > 0 ? (
                              <span className="text-red-600 font-semibold">
                                −{rec.tardiness_minutes} min
                              </span>
                            ) : (
                              <span className="text-emerald-600 font-medium">✓ On time</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {parseResult.valid.length > 10 && (
                    <div className="px-3 py-2 bg-gray-50 text-xs text-gray-400 text-center">
                      +{parseResult.valid.length - 10} more records
                    </div>
                  )}
                </div>

                <div className="flex gap-3 mt-4">
                  <button
                    onClick={handleReset}
                    className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleImport}
                    className="flex-1 bg-blue-600 text-white text-sm font-medium py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
                  >
                    Import {parseResult.valid.length} Records
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-6">
                <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-gray-900">No valid records to import</p>
                <p className="text-xs text-gray-500 mt-1">Fix the errors above and try again</p>
                <button onClick={handleReset} className="mt-3 text-sm text-blue-600 hover:underline">
                  Try another file
                </button>
              </div>
            )}
          </div>
        )}

        {/* Uploading */}
        {step === 'uploading' && (
          <div className="flex items-center gap-3 p-6 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
            <span className="text-sm">Importing records to database...</span>
          </div>
        )}

        {/* Done */}
        {step === 'done' && uploadResult && (
          <div className="text-center py-8">
            <div className="w-14 h-14 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <p className="font-semibold text-gray-900">Import Complete!</p>
            <p className="text-sm text-gray-500 mt-1">
              {uploadResult.inserted} records saved with shift assignments
            </p>
            {parseResult && parseResult.warnings.length > 0 && (
              <p className="text-xs text-yellow-600 mt-1">
                {parseResult.warnings.length} duplicate(s) skipped
              </p>
            )}
            <button onClick={handleReset} className="mt-4 text-sm text-blue-600 hover:underline">
              Upload another file
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
