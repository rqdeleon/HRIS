'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import { FileDown, Printer, Loader2, Users, Building2, Search, X, User } from 'lucide-react'
import { toast } from 'sonner'

import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatHours } from '@/lib/payroll'
import { DepartmentRow } from '@/types'

interface PayrollRun { id: string; start_date: string; end_date: string; status: string }
interface EmployeeOption {
  id: string; name: string; employee_id: string
  position?: string | null; department?: string | null; department_id?: string | null
  sss_number?: string | null; philhealth_number?: string | null
  pagibig_number?: string | null; tin_id?: string | null
}
interface Props {
  payrollRuns: PayrollRun[]; 
  employees: EmployeeOption[];
  departmentData: DepartmentRow[];
  companyName: string; companyAddress: string; companyEmail: string
}
interface PayslipData {
  employee_name: string; employee_code: string; employee_email: string
  employee_department: string | null; employee_department_id: string | null
  position?: string | null; hourly_rate: number
  regular_hours: number; overtime_hours: number
  regular_pay: number; overtime_pay: number; gross_pay: number
  philhealth_ee: number; sss_ee: number; pagibig_ee: number
  withholding_tax: number; total_mandatory_deductions: number
  manual_deductions: number; total_deductions: number
  net_pay: number; total_pay: number; tardiness_minutes: number
  start_date: string; end_date: string
  sss_number?: string | null; philhealth_number?: string | null
  pagibig_number?: string | null; tin_id?: string | null
}

type Mode = 'individual' | 'bulk'

// jsPDF built-in fonts don't support ₱ — use PHP prefix
function phpFmt(n: number) {
  return 'PHP ' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function drawDeptSummary(doc: any, autoTable: any, deptName: string, items: PayslipData[], run: PayrollRun, co: { name: string; address: string; email: string }) {
  const pageW = doc.internal.pageSize.width
  doc.setFontSize(18); doc.setFont('helvetica', 'bold'); doc.setTextColor(0)
  doc.text(co.name, 20, 25)
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(120)
  if (co.address) doc.text(co.address, 20, 32)
  if (co.email) doc.text(co.email, 20, 37)
  doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(0)
  doc.text('PAYROLL SUMMARY', pageW - 20, 25, { align: 'right' })
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(120)
  doc.text(`Period: ${run.start_date} to ${run.end_date}`, pageW - 20, 32, { align: 'right' })
  doc.setDrawColor(200); doc.line(20, 43, 190, 43)
  doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(0)
  doc.text(`Department: ${deptName}`, 20, 52)
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(120)
  doc.text(`${items.length} employee(s)`, 20, 58)

  const totals = items.reduce((a, b) => ({
    gross: a.gross + b.gross_pay,
    deductions: a.deductions + b.total_deductions,
    net: a.net + b.net_pay,
  }), { gross: 0, deductions: 0, net: 0 })

  autoTable(doc, {
    startY: 63,
    head: [['#', 'Employee', 'Position', 'Gross Pay', 'Deductions', 'Net Pay']],
    body: items.map((item, i) => [
      String(i + 1), item.employee_name, item.position ?? '—',
      phpFmt(item.gross_pay), phpFmt(item.total_deductions), phpFmt(item.net_pay),
    ]),
    foot: [['', 'TOTAL', '', phpFmt(totals.gross), phpFmt(totals.deductions), phpFmt(totals.net)]],
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [239, 246, 255], textColor: [30, 64, 175], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 10 }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
    margin: { left: 20, right: 20 },
  })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function drawPayslip(doc: any, autoTable: any, payslip: PayslipData, run: PayrollRun, co: { name: string; address: string; email: string }) {
  const pageW = doc.internal.pageSize.width
  doc.setFontSize(18); doc.setFont('helvetica', 'bold'); doc.setTextColor(0)
  doc.text(co.name, 20, 25)
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(120)
  if (co.address) doc.text(co.address, 20, 32)
  if (co.email) doc.text(co.email, 20, 37)
  doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(0)
  doc.text('PAYSLIP', pageW - 20, 25, { align: 'right' })
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(120)
  doc.text(`Period: ${run.start_date} to ${run.end_date}`, pageW - 20, 32, { align: 'right' })
  doc.setDrawColor(200); doc.line(20, 45, 190, 45)

  doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.setTextColor(0)
  doc.text('Employee Information', 20, 55)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9)

  const leftRows: [string, string][] = [
    ['Employee ID', payslip.employee_code], ['Name', payslip.employee_name],
    ['Email', payslip.employee_email], ['Department', payslip.employee_department ?? '—'],
    ['Position', payslip.position ?? '—'], ['Rate/hr', phpFmt(payslip.hourly_rate)],
  ]
  const rightRows: [string, string][] = [
    ['SSS No.', payslip.sss_number ?? '—'], ['PhilHealth No.', payslip.philhealth_number ?? '—'],
    ['Pag-IBIG No.', payslip.pagibig_number ?? '—'], ['TIN', payslip.tin_id ?? '—'],
  ]
  leftRows.forEach(([label, value], i) => {
    doc.setTextColor(120); doc.text(label + ':', 20, 63 + i * 6)
    doc.setTextColor(30); doc.text(value, 60, 63 + i * 6)
  })
  rightRows.forEach(([label, value], i) => {
    doc.setTextColor(120); doc.text(label + ':', 110, 63 + i * 6)
    doc.setTextColor(30); doc.text(value, 148, 63 + i * 6)
  })
  doc.setDrawColor(230); doc.line(20, 103, 190, 103)

  autoTable(doc, {
    startY: 108,
    head: [['Earnings', 'Hours', 'Rate', 'Amount']],
    body: [
      ['Regular Pay', formatHours(payslip.regular_hours), phpFmt(payslip.hourly_rate), phpFmt(payslip.regular_pay)],
      ...(payslip.overtime_hours > 0
        ? [['Overtime Pay', formatHours(payslip.overtime_hours), `${phpFmt(payslip.hourly_rate)} x 1.25`, phpFmt(payslip.overtime_pay)]]
        : []),
    ],
    foot: [['', '', 'Gross Pay', phpFmt(payslip.gross_pay)]],
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [239, 246, 255], textColor: [30, 64, 175], fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    margin: { left: 20, right: 20 },
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const earningsY = (doc as any).lastAutoTable.finalY
  const deductionBody: string[][] = []
  if (payslip.sss_ee > 0) deductionBody.push(['SSS (Employee)', phpFmt(payslip.sss_ee)])
  if (payslip.philhealth_ee > 0) deductionBody.push(['PhilHealth (Employee)', phpFmt(payslip.philhealth_ee)])
  if (payslip.pagibig_ee > 0) deductionBody.push(['Pag-IBIG (Employee)', phpFmt(payslip.pagibig_ee)])
  if (payslip.withholding_tax > 0) deductionBody.push(['Withholding Tax (BIR)', phpFmt(payslip.withholding_tax)])
  if (payslip.manual_deductions > 0) deductionBody.push(['Other Deductions', phpFmt(payslip.manual_deductions)])

  if (deductionBody.length > 0) {
    autoTable(doc, {
      startY: earningsY + 6,
      head: [['Deductions', 'Amount']], body: deductionBody,
      foot: [['Total Deductions', phpFmt(payslip.total_deductions)]],
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [220, 38, 38], textColor: 255, fontStyle: 'bold' },
      footStyles: { fillColor: [254, 242, 242], textColor: [153, 27, 27], fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 140 }, 1: { halign: 'right' } },
      margin: { left: 20, right: 20 },
    })
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const afterY = (doc as any).lastAutoTable.finalY + 8
  doc.setFillColor(37, 99, 235)
  doc.roundedRect(20, afterY, 170, 12, 2, 2, 'F')
  doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(255)
  doc.text('NET PAY', 26, afterY + 8)
  doc.text(phpFmt(payslip.net_pay), pageW - 24, afterY + 8, { align: 'right' })

  if (payslip.tardiness_minutes > 0) {
    doc.setFontSize(8.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(180, 30, 30)
    doc.text(
      `Note: Tardiness of ${payslip.tardiness_minutes} min (${(payslip.tardiness_minutes / 60).toFixed(2)} hrs) is reflected in the hours above.`,
      20, afterY + 24
    )
  }
}

async function loadPayslipItems(
  supabase: ReturnType<typeof createClient>,
  payrollRunId: string,
  run: PayrollRun,
  employeeUuids: string[],
  allEmployees: EmployeeOption[]
): Promise<PayslipData[]> {
  if (employeeUuids.length === 0) return []
  const [{ data: summaryItems }, { data: allAtt }] = await Promise.all([
    supabase.from('payroll_summary').select('*')
      .eq('payroll_run_id', payrollRunId).in('employee_uuid', employeeUuids),
    supabase.from('attendance').select('employee_id, tardiness_minutes')
      .in('employee_id', employeeUuids).gte('date', run.start_date).lte('date', run.end_date),
  ])
  return (summaryItems ?? []).map((item) => {
    const tardiness = (allAtt ?? [])
      .filter((a: { employee_id: string }) => a.employee_id === item.employee_uuid)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .reduce((s: number, a: any) => s + (a.tardiness_minutes ?? 0), 0)
    const emp = allEmployees.find((e) => e.id === item.employee_uuid)
    return {
      ...item,
      position: emp?.position ?? null,
      sss_number: emp?.sss_number ?? null,
      philhealth_number: emp?.philhealth_number ?? null,
      pagibig_number: emp?.pagibig_number ?? null,
      tin_id: emp?.tin_id ?? null,
      tardiness_minutes: tardiness,
    } as PayslipData
  })
}

export function PayslipClient({ payrollRuns, employees, departmentData, companyName, companyAddress, companyEmail }: Props) {
  const co = useMemo(() => ({ name: companyName, address: companyAddress, email: companyEmail }), [companyName, companyAddress, companyEmail])

  const [mode, setMode] = useState<Mode>('individual')
  const [payrollRunId, setPayrollRunId] = useState(payrollRuns[0]?.id ?? '')

  // Individual mode
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [selectedEmp, setSelectedEmp] = useState<EmployeeOption | null>(null)
  const [loading, setLoading] = useState(false)
  const [payslip, setPayslip] = useState<PayslipData | null>(null)

  // Bulk mode
  const [bulkLoading, setBulkLoading] = useState(false)
  const [progress, setProgress] = useState<{ current: number; total: number; label: string } | null>(null)

  const searchRef = useRef<HTMLDivElement>(null)
  const inp = 'border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white'

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const run = payrollRuns.find((r) => r.id === payrollRunId)

  const departments = useMemo(() => {
    const seen = new Set<string>()
    const list: { id: string; name: string; empCount: number }[] = []
    for (const e of employees) {
      const key = e.department_id ?? e.department ?? ''
      const depName = departmentData.filter( dept => dept.id == e.department_id)

      if (!key) continue
      if (!seen.has(key)) {
        seen.add(key)
        list.push({ id: e.department_id ?? e.department ?? key, name: depName[0].name ?? key, empCount: 0 })
      }
      const d = list.find((d) => d.id === key)
      if (d) d.empCount++
    }
    return list.sort((a, b) => a.name.localeCompare(b.name))
  }, [employees])

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return []
    const q = searchQuery.toLowerCase()
    return employees.filter((e) =>
      e.name.toLowerCase().includes(q) || e.employee_id.toLowerCase().includes(q)
    ).slice(0, 10)
  }, [employees, searchQuery])

  const handleGenerate = async () => {
    if (!payrollRunId || !selectedEmp || !run) return
    setLoading(true); setPayslip(null)
    try {
      const supabase = createClient()
      const items = await loadPayslipItems(supabase, payrollRunId, run, [selectedEmp.id], employees)
      if (items.length === 0) { toast.error('No payroll record found for this employee in the selected run.'); return }
      setPayslip(items[0])
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to generate payslip')
    } finally {
      setLoading(false)
    }
  }

  const handlePDFExport = async () => {
    if (!payslip || !run) return
    setLoading(true)
    try {
      const { default: jsPDF } = await import('jspdf')
      const { default: autoTable } = await import('jspdf-autotable')
      const doc = new jsPDF({ orientation: 'portrait', format: 'a4' })
      drawPayslip(doc, autoTable, payslip, run, co)
      doc.save(`payslip-${payslip.employee_code}-${run.start_date}.pdf`)
      toast.success('Payslip downloaded.')
    } catch {
      toast.error('PDF export failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleBulkDept = async (deptId: string, deptName: string) => {
    if (!payrollRunId || !run) return
    const deptEmpIds = employees
      .filter((e) => (e.department_id ?? e.department ?? '') === deptId)
      .map((e) => e.id)
    if (deptEmpIds.length === 0) { toast.error('No employees found for this department.'); return }

    setBulkLoading(true)
    setProgress({ current: 0, total: deptEmpIds.length, label: `Fetching data for ${deptName}…` })
    try {
      const supabase = createClient()
      const items = await loadPayslipItems(supabase, payrollRunId, run, deptEmpIds, employees)
      if (items.length === 0) { toast.error('No payroll records found for this department.'); return }

      const { default: jsPDF } = await import('jspdf')
      const { default: autoTable } = await import('jspdf-autotable')
      const doc = new jsPDF({ orientation: 'portrait', format: 'a4' })

      setProgress({ current: 0, total: items.length, label: 'Generating summary page…' })
      drawDeptSummary(doc, autoTable, deptName, items, run, co)

      for (let i = 0; i < items.length; i++) {
        setProgress({ current: i + 1, total: items.length, label: `Generating: ${items[i].employee_name}` })
        doc.addPage()
        drawPayslip(doc, autoTable, items[i], run, co)
      }

      doc.save(`payslips-${deptName.replace(/\s+/g, '-')}-${run.start_date}.pdf`)
      toast.success(`Generated ${items.length} payslip${items.length !== 1 ? 's' : ''} for ${deptName}.`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Bulk export failed.')
    } finally {
      setBulkLoading(false); setProgress(null)
    }
  }

  const handleBulkAll = async () => {
    if (!payrollRunId || !run) return
    setBulkLoading(true)
    setProgress({ current: 0, total: employees.length, label: 'Fetching payroll data…' })
    try {
      const supabase = createClient()
      const allItems = await loadPayslipItems(supabase, payrollRunId, run, employees.map((e) => e.id), employees)
      if (allItems.length === 0) { toast.error('No payroll records found for this run.'); return }

      const { default: jsPDF } = await import('jspdf')
      const { default: autoTable } = await import('jspdf-autotable')
      const doc = new jsPDF({ orientation: 'portrait', format: 'a4' })

      let pageCount = 0; let slipCount = 0

      for (const dept of departments) {
        const deptItems = allItems.filter(
          (item) => (item.employee_department_id ?? item.employee_department ?? '') === dept.id
        )
        if (deptItems.length === 0) continue
        if (pageCount > 0) doc.addPage()
        setProgress({ current: slipCount, total: allItems.length, label: `Summary: ${dept.name}` })
        drawDeptSummary(doc, autoTable, dept.name, deptItems, run, co)
        pageCount++
        for (const item of deptItems) {
          doc.addPage()
          drawPayslip(doc, autoTable, item, run, co)
          slipCount++; pageCount++
          setProgress({ current: slipCount, total: allItems.length, label: `Generating: ${item.employee_name}` })
        }
      }

      const noDeptItems = allItems.filter((item) => !item.employee_department_id && !item.employee_department)
      if (noDeptItems.length > 0) {
        if (pageCount > 0) doc.addPage()
        drawDeptSummary(doc, autoTable, 'No Department', noDeptItems, run, co)
        pageCount++
        for (const item of noDeptItems) {
          doc.addPage()
          drawPayslip(doc, autoTable, item, run, co)
          slipCount++
        }
      }

      doc.save(`payslips-all-${run.start_date}.pdf`)
      toast.success(`Generated ${slipCount} payslip${slipCount !== 1 ? 's' : ''} across ${departments.length} department${departments.length !== 1 ? 's' : ''}.`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Bulk export failed.')
    } finally {
      setBulkLoading(false); setProgress(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* Mode toggle */}
      <div className="flex gap-2 print:hidden">
        {(['individual', 'bulk'] as Mode[]).map((m) => (
          <button key={m} onClick={() => setMode(m)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              mode === m ? 'bg-blue-600 text-white shadow-sm' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {m === 'individual' ? <User className="w-4 h-4" /> : <Users className="w-4 h-4" />}
            {m === 'individual' ? 'Individual' : 'Bulk Generate'}
          </button>
        ))}
      </div>

      {/* ── Individual Mode ── */}
      {mode === 'individual' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4 print:hidden">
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

              <div ref={searchRef}>
                <label className="block text-sm font-medium text-gray-700 mb-1">Employee *</label>
                {selectedEmp ? (
                  <div className="flex items-center justify-between border border-gray-300 rounded-lg px-3 py-2 bg-white">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{selectedEmp.name}</p>
                      <p className="text-xs text-gray-400">{selectedEmp.employee_id} · {selectedEmp.department ?? 'No department'}</p>
                    </div>
                    <button onClick={() => { setSelectedEmp(null); setPayslip(null); setSearchQuery('') }}
                      className="text-gray-400 hover:text-red-500 ml-2 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search by name or employee ID…"
                      value={searchQuery}
                      onChange={(e) => { setSearchQuery(e.target.value); setSearchOpen(true) }}
                      onFocus={() => setSearchOpen(true)}
                      className={`w-full pl-9 ${inp}`}
                    />
                    {searchOpen && searchQuery.trim() && (
                      <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-52 overflow-y-auto">
                        {searchResults.length > 0 ? searchResults.map((e) => (
                          <button key={e.id}
                            onClick={() => { setSelectedEmp(e); setSearchQuery(''); setSearchOpen(false) }}
                            className="w-full text-left px-3 py-2.5 hover:bg-gray-50 border-b border-gray-50 last:border-0 transition-colors"
                          >
                            <p className="text-sm font-medium text-gray-900">{e.name}</p>
                            <p className="text-xs text-gray-400">{e.employee_id} · {e.department ?? 'No department'}</p>
                          </button>
                        )) : (
                          <div className="px-3 py-4 text-center text-sm text-gray-500">No employees found</div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button onClick={handleGenerate} disabled={loading || !payrollRunId || !selectedEmp}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <User className="w-4 h-4" />}
                {loading ? 'Generating…' : 'Generate Payslip'}
              </button>
            </div>

            {payslip && (
              <div className="space-y-2 print:hidden">
                <button onClick={handlePDFExport} disabled={loading}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                  Download PDF
                </button>
                <button onClick={() => window.print()}
                  className="w-full flex items-center justify-center gap-2 border border-gray-300 text-gray-700 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">
                  <Printer className="w-4 h-4" /> Print
                </button>
              </div>
            )}
          </div>

          {/* Preview */}
          <div className="lg:col-span-2">
            {!payslip ? (
              <div className="bg-white rounded-xl border border-gray-200 p-10 min-h-64 flex flex-col items-center justify-center text-center print:hidden">
                {loading ? (
                  <>
                    <Loader2 className="w-12 h-12 text-blue-400 animate-spin mb-4" />
                    <h3 className="font-semibold text-gray-900 mb-1">Generating payslip…</h3>
                    <p className="text-sm text-gray-500">Fetching payroll data, please wait.</p>
                  </>
                ) : (
                  <>
                    <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center mb-4">
                      <FileDown className="w-7 h-7 text-blue-600" />
                    </div>
                    <h3 className="font-semibold text-gray-900 mb-2">No payslip generated yet</h3>
                    <p className="text-sm text-gray-500">Search for an employee and click Generate Payslip.</p>
                  </>
                )}
              </div>
            ) : (
              <div id="payslip-preview" className="bg-white rounded-xl border border-gray-200 p-8 print:rounded-none print:border-none print:shadow-none">
                <div className="flex items-start justify-between mb-6 pb-6 border-b-2 border-gray-200">
                  <div>
                    <h1 className="text-2xl font-bold text-gray-900">{co.name}</h1>
                    {co.address && <p className="text-sm text-gray-500 mt-0.5">{co.address}</p>}
                    {co.email && <p className="text-sm text-gray-500">{co.email}</p>}
                  </div>
                  <div className="text-right">
                    <h2 className="text-xl font-bold text-blue-600">PAYSLIP</h2>
                    <p className="text-sm text-gray-500 mt-1">{run?.start_date} – {run?.end_date}</p>
                    <span className={`inline-flex mt-1 items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      run?.status === 'approved' ? 'bg-green-50 text-green-700' : 'bg-yellow-50 text-yellow-700'
                    }`}>
                      {run?.status === 'approved' ? 'Approved' : 'Draft'}
                    </span>
                  </div>
                </div>

                <div className="mb-6 grid grid-cols-2 gap-x-8 gap-y-2">
                  {[
                    { label: 'Employee ID', value: payslip.employee_code },
                    { label: 'Name', value: payslip.employee_name },
                    { label: 'Email', value: payslip.employee_email },
                    { label: 'Department', value: payslip.employee_department ?? '—' },
                    { label: 'Position', value: payslip.position ?? '—' },
                    { label: 'Rate/hr', value: formatCurrency(payslip.hourly_rate) },
                    { label: 'SSS No.', value: payslip.sss_number ?? '—' },
                    { label: 'PhilHealth No.', value: payslip.philhealth_number ?? '—' },
                    { label: 'Pag-IBIG No.', value: payslip.pagibig_number ?? '—' },
                    { label: 'TIN', value: payslip.tin_id ?? '—' },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-baseline gap-2">
                      <span className="text-xs text-gray-400 w-28 shrink-0">{label}:</span>
                      <span className="text-sm font-medium text-gray-900">{value}</span>
                    </div>
                  ))}
                </div>

                <div className="mb-4">
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Earnings</h3>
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
                        <td colSpan={3} className="px-4 py-2 font-semibold text-blue-900 text-sm">Gross Pay</td>
                        <td className="px-4 py-2 text-right font-semibold text-blue-700 tabular-nums">{formatCurrency(payslip.gross_pay)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {payslip.total_deductions > 0 && (
                  <div className="mb-4">
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Statutory Deductions</h3>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-red-600 text-white">
                          <th className="text-left px-4 py-2 text-xs font-semibold rounded-tl">Description</th>
                          <th className="text-right px-4 py-2 text-xs font-semibold rounded-tr">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payslip.philhealth_ee > 0 && <tr className="border-b border-gray-100"><td className="px-4 py-2.5 text-gray-700">PhilHealth (Employee)</td><td className="px-4 py-2.5 text-right tabular-nums text-red-600">{formatCurrency(payslip.philhealth_ee)}</td></tr>}
                        {payslip.sss_ee > 0 && <tr className="border-b border-gray-100"><td className="px-4 py-2.5 text-gray-700">SSS (Employee)</td><td className="px-4 py-2.5 text-right tabular-nums text-red-600">{formatCurrency(payslip.sss_ee)}</td></tr>}
                        {payslip.pagibig_ee > 0 && <tr className="border-b border-gray-100"><td className="px-4 py-2.5 text-gray-700">Pag-IBIG (Employee)</td><td className="px-4 py-2.5 text-right tabular-nums text-red-600">{formatCurrency(payslip.pagibig_ee)}</td></tr>}
                        {payslip.withholding_tax > 0 && <tr className="border-b border-gray-100"><td className="px-4 py-2.5 text-gray-700">Withholding Tax (BIR)</td><td className="px-4 py-2.5 text-right tabular-nums text-red-600">{formatCurrency(payslip.withholding_tax)}</td></tr>}
                        {payslip.manual_deductions > 0 && <tr className="border-b border-gray-100"><td className="px-4 py-2.5 text-gray-700">Other Deductions</td><td className="px-4 py-2.5 text-right tabular-nums text-orange-600">{formatCurrency(payslip.manual_deductions)}</td></tr>}
                      </tbody>
                      <tfoot>
                        <tr className="bg-red-50">
                          <td className="px-4 py-2 font-semibold text-red-900 text-sm">Total Deductions</td>
                          <td className="px-4 py-2 text-right font-semibold text-red-700 tabular-nums">{formatCurrency(payslip.total_deductions)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}

                <div className="bg-blue-600 rounded-lg px-4 py-3 flex items-center justify-between mb-4">
                  <span className="font-bold text-white text-base">NET PAY</span>
                  <span className="font-bold text-white text-xl tabular-nums">{formatCurrency(payslip.net_pay)}</span>
                </div>

                {payslip.tardiness_minutes > 0 && (
                  <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-2.5 text-xs text-red-700 mb-4">
                    ⚠ <strong>Tardiness:</strong> {payslip.tardiness_minutes} minute(s) ({(payslip.tardiness_minutes / 60).toFixed(2)} hrs) deducted from payable hours before computation.
                  </div>
                )}

                <div className="mt-6 pt-4 border-t border-gray-100 grid grid-cols-2 gap-8">
                  <div className="text-center"><div className="border-b border-gray-400 mb-1 mt-8" /><p className="text-xs text-gray-400">Employee Signature / Date</p></div>
                  <div className="text-center"><div className="border-b border-gray-400 mb-1 mt-8" /><p className="text-xs text-gray-400">Authorized Signatory / Date</p></div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Bulk Mode ── */}
      {mode === 'bulk' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Payroll Run *</label>
                <select value={payrollRunId} onChange={(e) => setPayrollRunId(e.target.value)} className={`w-full max-w-sm ${inp}`}>
                  <option value="">— Select payroll run —</option>
                  {payrollRuns.map((r) => (
                    <option key={r.id} value={r.id}>{r.start_date} – {r.end_date} ({r.status})</option>
                  ))}
                </select>
              </div>
              <button onClick={handleBulkAll} disabled={bulkLoading || !payrollRunId}
                className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap">
                {bulkLoading && !progress ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                Generate All Departments
              </button>
            </div>
          </div>

          {progress && (
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-blue-700 font-medium truncate pr-4">{progress.label}</span>
                <span className="text-blue-500 tabular-nums font-mono shrink-0">{progress.current}/{progress.total}</span>
              </div>
              <div className="w-full bg-blue-100 rounded-full h-1.5">
                <div
                  className="bg-blue-600 h-1.5 rounded-full transition-all duration-200"
                  style={{ width: `${progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 5}%` }}
                />
              </div>
            </div>
          )}

          {departments.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {departments.map((dept) => (
                <div key={dept.id} className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-900 text-sm">{dept.name}</h4>
                      <p className="text-xs text-gray-500 mt-0.5">{dept.empCount} employee{dept.empCount !== 1 ? 's' : ''}</p>
                    </div>
                  </div>
                  <button onClick={() => handleBulkDept(dept.id, dept.name)} disabled={bulkLoading || !payrollRunId}
                    className="flex items-center justify-center gap-2 border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
                    <FileDown className="w-4 h-4" />
                    Generate PDF
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 p-10 flex flex-col items-center justify-center text-center">
              <Users className="w-10 h-10 text-gray-300 mb-3" />
              <p className="text-sm text-gray-500">No departments found. Assign employees to departments first.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
