'use client'

import { useState } from 'react'
import { FileDown, Loader2, BarChart2, Clock, DollarSign } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatHours } from '@/lib/payroll'

interface PayrollRun { id: string; start_date: string; end_date: string; status: string; created_at: string }
interface Department  { id: string; name: string }
interface Employee    { id: string; name: string; employee_id: string }

interface Props {
  payrollRuns: PayrollRun[]
  departments: Department[]
  employees: Employee[]
}

type ReportType = 'payroll' | 'attendance'

// ── PDF export helper (dynamic import to avoid SSR) ───────────
async function exportToPDF(
  title: string,
  columns: string[],
  rows: (string | number)[][][],
  filename: string
) {
  const { default: jsPDF }    = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: 'landscape' })
  doc.setFontSize(14); doc.setFont('helvetica', 'bold')
  doc.text(title, 14, 16)
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(100)
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 23)
  autoTable(doc, {
    head: [columns],
    body: rows as string[][][],
    startY: 28,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [249, 250, 251] },
    margin: { left: 14, right: 14 },
  })
  doc.save(`${filename}.pdf`)
}

function exportToCSV(columns: string[], rows: (string | number)[][], filename: string) {
  const csv = [
    columns.join(','),
    ...rows.map((r) => r.map((c) => {
      const s = String(c ?? '')
      return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s
    }).join(','))
  ].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const a    = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${filename}.csv`; a.click()
  URL.revokeObjectURL(a.href)
}

export function ReportsClient({ payrollRuns, departments, employees }: Props) {
  const [reportType, setReportType]   = useState<ReportType>('payroll')
  const [payrollRunId, setPayrollRunId] = useState<string>(payrollRuns[0]?.id ?? '')
  const [deptFilter, setDeptFilter]   = useState<string>('')
  const [dateFrom, setDateFrom]       = useState<string>(() => {
    const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10)
  })
  const [dateTo, setDateTo] = useState<string>(new Date().toISOString().slice(0, 10))
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)

  const inp = "border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"

  const handleGenerate = async (format: 'pdf' | 'csv') => {
    setLoading(true); setError(null)
    try {
      const supabase = createClient()

      if (reportType === 'payroll') {
        if (!payrollRunId) { setError('Please select a payroll run.'); setLoading(false); return }

        let query = supabase.from('payroll_summary').select('*').eq('payroll_run_id', payrollRunId)
        if (deptFilter) query = query.eq('employee_department', deptFilter)
        const { data, error: qErr } = await query.order('employee_name')
        if (qErr) throw qErr

        const run = payrollRuns.find((r) => r.id === payrollRunId)
        const title = `Payroll Report: ${run?.start_date} to ${run?.end_date}`
        const cols  = ['Employee ID', 'Name', 'Department', 'Rate/hr', 'Reg. Hrs', 'OT Hrs', 'Reg. Pay', 'OT Pay', 'Total Pay']
        const rows  = (data ?? []).map((r) => [
          r.employee_code, r.employee_name, r.employee_department ?? '—',
          formatCurrency(r.hourly_rate), formatHours(r.regular_hours), formatHours(r.overtime_hours),
          formatCurrency(r.regular_pay), formatCurrency(r.overtime_pay), formatCurrency(r.total_pay),
        ])

        if (format === 'pdf') await exportToPDF(title, cols, rows, `payroll-report-${run?.start_date}`)
        else exportToCSV(cols, rows, `payroll-report-${run?.start_date}`)

      } else {
        // Attendance report
        let query = supabase.from('attendance_detail').select('*').gte('date', dateFrom).lte('date', dateTo)
        if (deptFilter) query = query.eq('employee_department', deptFilter)
        const { data, error: qErr } = await query.order('date', { ascending: false }).order('employee_name')
        if (qErr) throw qErr

        const title = `Attendance Report: ${dateFrom} to ${dateTo}`
        const cols  = ['Employee ID', 'Name', 'Department', 'Date', 'Time In', 'Time Out', 'Hours', 'Shift', 'Tardiness (min)']
        const rows  = (data ?? []).map((r) => [
          r.employee_code ?? '', r.employee_name, r.employee_department ?? '—',
          r.date, r.time_in?.slice(0,5), r.time_out?.slice(0,5) ?? '—',
          r.hours_worked?.toFixed(2) ?? '—', r.shift_name ?? '—', r.tardiness_minutes ?? 0,
        ])

        if (format === 'pdf') await exportToPDF(title, cols, rows, `attendance-report-${dateFrom}`)
        else exportToCSV(cols, rows, `attendance-report-${dateFrom}`)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* ── Config Panel ── */}
      <div className="lg:col-span-1 space-y-5">

        {/* Report type cards */}
        <div className="grid grid-cols-2 gap-3">
          {([
            { type: 'payroll' as ReportType,    icon: DollarSign, label: 'Payroll Report' },
            { type: 'attendance' as ReportType, icon: Clock,      label: 'Attendance Report' },
          ]).map(({ type, icon: Icon, label }) => (
            <button
              key={type}
              onClick={() => setReportType(type)}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border text-sm font-medium transition-all ${
                reportType === type
                  ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                  : 'bg-white border-gray-200 text-gray-700 hover:border-blue-300'
              }`}
            >
              <Icon className="w-5 h-5" />
              {label}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h3 className="font-semibold text-gray-900 text-sm">Filters</h3>

          {reportType === 'payroll' ? (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Payroll Run *</label>
              <select value={payrollRunId} onChange={(e) => setPayrollRunId(e.target.value)} className={`w-full ${inp}`}>
                <option value="">— Select payroll run —</option>
                {payrollRuns.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.start_date} – {r.end_date} ({r.status})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">From</label>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={`w-full ${inp}`} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">To</label>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={`w-full ${inp}`} />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className={`w-full ${inp}`}>
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
            </select>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-700">{error}</div>
        )}

        {/* Export buttons */}
        <div className="space-y-2">
          <button
            onClick={() => handleGenerate('pdf')}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            {loading ? 'Generating…' : 'Export as PDF'}
          </button>
          <button
            onClick={() => handleGenerate('csv')}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 border border-gray-300 text-gray-700 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            <FileDown className="w-4 h-4" /> Export as CSV
          </button>
        </div>
      </div>

      {/* ── Info / Preview placeholder ── */}
      <div className="lg:col-span-2">
        <div className="bg-white rounded-xl border border-gray-200 p-8 h-full flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center mb-4">
            <BarChart2 className="w-7 h-7 text-blue-600" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-2">
            {reportType === 'payroll' ? 'Payroll Report' : 'Attendance Report'}
          </h3>
          <p className="text-sm text-gray-500 max-w-sm">
            {reportType === 'payroll'
              ? 'Select a payroll run and click Export to download a complete breakdown of employee pay including regular hours, overtime, and deductions.'
              : 'Select a date range and click Export to download attendance records including time-in/out, shift assignments, and tardiness data.'}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3 w-full max-w-xs text-xs text-left">
            {reportType === 'payroll' ? (
              <>
                <div className="bg-gray-50 rounded-lg p-3"><p className="font-medium text-gray-700">Includes</p><ul className="mt-1 text-gray-500 space-y-0.5"><li>• Employee ID & name</li><li>• Department</li><li>• Regular hours</li><li>• Overtime hours</li><li>• Total pay</li></ul></div>
                <div className="bg-gray-50 rounded-lg p-3"><p className="font-medium text-gray-700">Formats</p><ul className="mt-1 text-gray-500 space-y-0.5"><li>• PDF (landscape)</li><li>• CSV (Excel-ready)</li></ul></div>
              </>
            ) : (
              <>
                <div className="bg-gray-50 rounded-lg p-3"><p className="font-medium text-gray-700">Includes</p><ul className="mt-1 text-gray-500 space-y-0.5"><li>• Time in / out</li><li>• Hours worked</li><li>• Shift name</li><li>• Tardiness (min)</li></ul></div>
                <div className="bg-gray-50 rounded-lg p-3"><p className="font-medium text-gray-700">Filters</p><ul className="mt-1 text-gray-500 space-y-0.5"><li>• Date range</li><li>• Department</li></ul></div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
