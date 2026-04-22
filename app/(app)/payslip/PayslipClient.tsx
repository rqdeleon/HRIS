'use client'

import { useState } from 'react'
import { FileDown, Printer, Loader2, User } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatHours } from '@/lib/payroll'

interface PayrollRun { id: string; start_date: string; end_date: string; status: string }
interface EmployeeOption { id: string; name: string; employee_id: string; position?: string | null; department?: string | null }

interface Props {
  payrollRuns: PayrollRun[]
  employees: EmployeeOption[]
  companyName: string
  companyAddress: string
  companyEmail: string
}

interface PayslipData {
  employee_name: string
  employee_code: string
  employee_email: string
  employee_department: string | null
  position?: string | null
  hourly_rate: number
  regular_hours: number
  overtime_hours: number
  regular_pay: number
  overtime_pay: number
  total_pay: number
  tardiness_minutes: number
  start_date: string
  end_date: string
}

export function PayslipClient({ payrollRuns, employees, companyName, companyAddress, companyEmail }: Props) {
  const [payrollRunId, setPayrollRunId] = useState(payrollRuns[0]?.id ?? '')
  const [employeeId,   setEmployeeId]   = useState('')
  const [loading,      setLoading]      = useState(false)
  const [error,        setError]        = useState<string | null>(null)
  const [payslip,      setPayslip]      = useState<PayslipData | null>(null)

  const inp = "border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"

  const handleGenerate = async () => {
    if (!payrollRunId || !employeeId) { setError('Please select both a payroll run and an employee.'); return }
    setLoading(true); setError(null); setPayslip(null)
    try {
      const supabase = createClient()

      // Get payroll summary item
      const { data: summaryItems } = await supabase
        .from('payroll_summary')
        .select('*')
        .eq('payroll_run_id', payrollRunId)
        .eq('employee_uuid', employeeId)
        .single()

      if (!summaryItems) { setError('No payroll record found for this employee in the selected run.'); setLoading(false); return }

      // Get total tardiness for this period
      const run = payrollRuns.find((r) => r.id === payrollRunId)
      const { data: att } = await supabase
        .from('attendance')
        .select('tardiness_minutes')
        .eq('employee_id', employeeId)
        .gte('date', run!.start_date)
        .lte('date', run!.end_date)

      const tardiness = (att ?? []).reduce((s, a) => s + (a.tardiness_minutes ?? 0), 0)

      const emp = employees.find((e) => e.id === employeeId)

      setPayslip({
        ...summaryItems,
        position: emp?.position ?? null,
        tardiness_minutes: tardiness,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate payslip')
    } finally {
      setLoading(false)
    }
  }

  const handlePrint = () => window.print()

  const handlePDFExport = async () => {
    if (!payslip) return
    setLoading(true)
    try {
      const { default: jsPDF }    = await import('jspdf')
      const { default: autoTable } = await import('jspdf-autotable')
      const doc = new jsPDF({ orientation: 'portrait', format: 'a4' })

      const run = payrollRuns.find((r) => r.id === payrollRunId)

      // Header
      doc.setFontSize(18); doc.setFont('helvetica', 'bold')
      doc.text(companyName, 20, 25)
      doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(120)
      if (companyAddress) doc.text(companyAddress, 20, 32)
      if (companyEmail)   doc.text(companyEmail, 20, 37)

      doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(0)
      doc.text('PAYSLIP', doc.internal.pageSize.width - 20, 25, { align: 'right' })
      doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(120)
      doc.text(`Period: ${run?.start_date} – ${run?.end_date}`, doc.internal.pageSize.width - 20, 32, { align: 'right' })

      // Divider
      doc.setDrawColor(200); doc.line(20, 45, 190, 45)

      // Employee info
      doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.setTextColor(0)
      doc.text('Employee Information', 20, 55)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(60)
      const infoRows = [
        ['Employee ID', payslip.employee_code],
        ['Name',        payslip.employee_name],
        ['Email',       payslip.employee_email],
        ['Department',  payslip.employee_department ?? '—'],
        ['Position',    payslip.position ?? '—'],
      ]
      infoRows.forEach(([label, value], i) => {
        doc.setTextColor(120); doc.text(label + ':', 20, 63 + i * 6)
        doc.setTextColor(30);  doc.text(value, 80, 63 + i * 6)
      })

      // Earnings table
      autoTable(doc, {
        startY: 100,
        head: [['Description', 'Hours', 'Rate', 'Amount']],
        body: [
          ['Regular Pay', formatHours(payslip.regular_hours), formatCurrency(payslip.hourly_rate), formatCurrency(payslip.regular_pay)],
          ['Overtime Pay', formatHours(payslip.overtime_hours), `${formatCurrency(payslip.hourly_rate)} × 1.25`, formatCurrency(payslip.overtime_pay)],
        ],
        foot: [['', '', 'TOTAL PAY', formatCurrency(payslip.total_pay)]],
        styles:     { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
        footStyles: { fillColor: [239, 246, 255], textColor: [30, 64, 175], fontStyle: 'bold', fontSize: 10 },
        margin: { left: 20, right: 20 },
      })

      // Tardiness note
      if (payslip.tardiness_minutes > 0) {
        const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
        doc.setFontSize(8.5); doc.setTextColor(180, 30, 30)
        doc.text(`⚠ Tardiness deduction: ${payslip.tardiness_minutes} minutes (${(payslip.tardiness_minutes / 60).toFixed(2)} hrs) already reflected in hours above.`, 20, y)
      }

      doc.save(`payslip-${payslip.employee_code}-${run?.start_date}.pdf`)
    } catch (e) {
      setError('PDF export failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const run = payrollRuns.find((r) => r.id === payrollRunId)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* ── Config ── */}
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h3 className="font-semibold text-gray-900 text-sm">Generate Payslip</h3>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payroll Run *</label>
            <select value={payrollRunId} onChange={(e) => setPayrollRunId(e.target.value)} className={`w-full ${inp}`}>
              <option value="">— Select payroll run —</option>
              {payrollRuns.map((r) => (
                <option key={r.id} value={r.id}>{r.start_date} – {r.end_date} ({r.status})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee *</label>
            <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={`w-full ${inp}`}>
              <option value="">— Select employee —</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name} ({e.employee_id})</option>
              ))}
            </select>
          </div>

          {error && <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded px-3 py-2">{error}</p>}

          <button
            onClick={handleGenerate}
            disabled={loading || !payrollRunId || !employeeId}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <User className="w-4 h-4" />}
            {loading ? 'Loading…' : 'Generate Payslip'}
          </button>
        </div>

        {payslip && (
          <div className="space-y-2">
            <button onClick={handlePDFExport} disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
              Download PDF
            </button>
            <button onClick={handlePrint}
              className="w-full flex items-center justify-center gap-2 border border-gray-300 text-gray-700 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">
              <Printer className="w-4 h-4" /> Print
            </button>
          </div>
        )}
      </div>

      {/* ── Payslip Preview ── */}
      <div className="lg:col-span-2">
        {!payslip ? (
          <div className="bg-white rounded-xl border border-gray-200 p-10 h-full flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center mb-4">
              <FileDown className="w-7 h-7 text-blue-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">No payslip generated yet</h3>
            <p className="text-sm text-gray-500">Select a payroll run and employee, then click Generate Payslip.</p>
          </div>
        ) : (
          <div id="payslip-preview" className="bg-white rounded-xl border border-gray-200 p-8 print:rounded-none print:border-none print:shadow-none">
            {/* Header */}
            <div className="flex items-start justify-between mb-6 pb-6 border-b-2 border-gray-200">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{companyName}</h1>
                {companyAddress && <p className="text-sm text-gray-500 mt-0.5">{companyAddress}</p>}
                {companyEmail && <p className="text-sm text-gray-500">{companyEmail}</p>}
              </div>
              <div className="text-right">
                <h2 className="text-xl font-bold text-blue-600">PAYSLIP</h2>
                <p className="text-sm text-gray-500 mt-1">
                  {run?.start_date} – {run?.end_date}
                </p>
                <span className={`inline-flex mt-1 items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                  run?.status === 'approved' ? 'bg-green-50 text-green-700' : 'bg-yellow-50 text-yellow-700'
                }`}>
                  {run?.status === 'approved' ? 'Approved' : 'Draft'}
                </span>
              </div>
            </div>

            {/* Employee info */}
            <div className="mb-6 grid grid-cols-2 gap-x-8 gap-y-2">
              {[
                { label: 'Employee ID', value: payslip.employee_code },
                { label: 'Name',        value: payslip.employee_name },
                { label: 'Email',       value: payslip.employee_email },
                { label: 'Department',  value: payslip.employee_department ?? '—' },
                { label: 'Position',    value: payslip.position ?? '—' },
                { label: 'Rate/hr',     value: formatCurrency(payslip.hourly_rate) },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-baseline gap-2">
                  <span className="text-xs text-gray-400 w-24 flex-shrink-0">{label}:</span>
                  <span className="text-sm font-medium text-gray-900">{value}</span>
                </div>
              ))}
            </div>

            {/* Earnings table */}
            <div className="mb-4">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Earnings Breakdown</h3>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-blue-600 text-white">
                    <th className="text-left px-4 py-2 text-xs font-semibold rounded-tl">Description</th>
                    <th className="text-right px-4 py-2 text-xs font-semibold">Hours</th>
                    <th className="text-right px-4 py-2 text-xs font-semibold">Rate</th>
                    <th className="text-right px-4 py-2 text-xs font-semibold rounded-tr">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-gray-100">
                    <td className="px-4 py-3 text-gray-700">Regular Pay</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatHours(payslip.regular_hours)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-gray-500">{formatCurrency(payslip.hourly_rate)}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{formatCurrency(payslip.regular_pay)}</td>
                  </tr>
                  {payslip.overtime_hours > 0 && (
                    <tr className="border-b border-gray-100 bg-orange-50/40">
                      <td className="px-4 py-3 text-gray-700">Overtime Pay</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatHours(payslip.overtime_hours)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-gray-500">{formatCurrency(payslip.hourly_rate)} × 1.25</td>
                      <td className="px-4 py-3 text-right font-medium text-orange-600 tabular-nums">{formatCurrency(payslip.overtime_pay)}</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-blue-50">
                    <td colSpan={3} className="px-4 py-3 font-bold text-blue-900">TOTAL PAY</td>
                    <td className="px-4 py-3 text-right font-bold text-blue-700 text-lg tabular-nums">{formatCurrency(payslip.total_pay)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Tardiness note */}
            {payslip.tardiness_minutes > 0 && (
              <div className="mt-3 bg-red-50 border border-red-100 rounded-lg px-4 py-2.5 text-xs text-red-700">
                ⚠ <strong>Tardiness:</strong> {payslip.tardiness_minutes} minute(s) ({(payslip.tardiness_minutes / 60).toFixed(2)} hrs) deducted from payable hours before computation.
              </div>
            )}

            {/* Footer */}
            <div className="mt-8 pt-4 border-t border-gray-100 grid grid-cols-2 gap-8">
              <div className="text-center">
                <div className="border-b border-gray-400 mb-1 mt-8" />
                <p className="text-xs text-gray-400">Employee Signature / Date</p>
              </div>
              <div className="text-center">
                <div className="border-b border-gray-400 mb-1 mt-8" />
                <p className="text-xs text-gray-400">Authorized Signatory / Date</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
