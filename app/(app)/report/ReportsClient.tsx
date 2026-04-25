'use client'

import { useState } from 'react'
import {
  FileDown, Loader2, DollarSign, Clock, Building2,
  BarChart, CalendarCheck, TrendingUp, Users, ChevronRight,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatHours } from '@/lib/payroll'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

// ── Types ──────────────────────────────────────────────────────

interface PayrollRun { id: string; start_date: string; end_date: string; status: string }
interface Department  { id: string; name: string }

interface Props {
  payrollRuns: PayrollRun[]
  departments: Department[]
}

type ReportType =
  | 'payroll'
  | 'payroll_by_dept'
  | 'company_summary'
  | 'attendance'
  | 'attendance_summary'
  | 'attendance_trends'
  | 'headcount'

type Category = 'Payroll' | 'Attendance' | 'Workforce'

interface ReportDef {
  type: ReportType
  category: Category
  icon: LucideIcon
  title: string
  description: string
  includes: string[]
}

// jsPDF built-in fonts don't support ₱ — use PHP prefix
function phpFmt(n: number) {
  return 'PHP ' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ── Catalog ────────────────────────────────────────────────────

const REPORTS: ReportDef[] = [
  {
    type: 'payroll',
    category: 'Payroll',
    icon: DollarSign,
    title: 'Payroll Report',
    description: 'Per-employee breakdown for a specific payroll run.',
    includes: ['Employee ID & name', 'Department', 'Reg. & OT hours', 'Reg. & OT pay', 'Deductions', 'Net pay'],
  },
  {
    type: 'payroll_by_dept',
    category: 'Payroll',
    icon: Building2,
    title: 'Payroll by Department',
    description: 'Aggregate payroll cost, overtime, and deductions grouped by department.',
    includes: ['Department totals', 'Total payroll cost', 'Overtime pay', 'Total deductions', 'Net pay'],
  },
  {
    type: 'company_summary',
    category: 'Payroll',
    icon: BarChart,
    title: 'Company Payroll Summary',
    description: 'Monthly, quarterly, or yearly rollup of total payroll cost and net pay.',
    includes: ['Period grouping', 'Total payroll cost', 'Total deductions', 'Net pay released', 'Run count'],
  },
  {
    type: 'attendance',
    category: 'Attendance',
    icon: Clock,
    title: 'Attendance Report',
    description: 'Detailed per-record attendance log for a date range.',
    includes: ['Time in / out', 'Hours worked', 'Shift name', 'Tardiness (min)'],
  },
  {
    type: 'attendance_summary',
    category: 'Attendance',
    icon: CalendarCheck,
    title: 'Attendance Summary',
    description: 'Per-employee totals: days worked, hours, and tardiness over a date range.',
    includes: ['Total days worked', 'Total hours worked', 'Late count', 'Total late minutes'],
  },
  {
    type: 'attendance_trends',
    category: 'Attendance',
    icon: TrendingUp,
    title: 'Attendance Trends',
    description: 'Monthly tardiness and estimated overtime trends over a date range.',
    includes: ['Month', 'Total records', 'Late count', 'Total tardiness (min)', 'Est. OT hours'],
  },
  {
    type: 'headcount',
    category: 'Workforce',
    icon: Users,
    title: 'Headcount Report',
    description: 'Employee count by department and hire growth over time.',
    includes: ['Total employees', 'Per department', '% of workforce', 'Growth by hire month'],
  },
]

const CAT: Record<Category, {
  iconBg: string; iconColor: string; headerBg: string; headerBorder: string;
  activeBg: string; activeBorder: string; dotColor: string
}> = {
  Payroll: {
    iconBg: 'bg-blue-100 dark:bg-blue-950/60',
    iconColor: 'text-blue-600 dark:text-blue-400',
    headerBg: 'bg-blue-50 dark:bg-blue-950/30',
    headerBorder: 'border-blue-200 dark:border-blue-900',
    activeBg: 'bg-blue-50 dark:bg-blue-950/40',
    activeBorder: 'border-l-blue-500',
    dotColor: 'bg-blue-500',
  },
  Attendance: {
    iconBg: 'bg-emerald-100 dark:bg-emerald-950/60',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    headerBg: 'bg-emerald-50 dark:bg-emerald-950/30',
    headerBorder: 'border-emerald-200 dark:border-emerald-900',
    activeBg: 'bg-emerald-50 dark:bg-emerald-950/40',
    activeBorder: 'border-l-emerald-500',
    dotColor: 'bg-emerald-500',
  },
  Workforce: {
    iconBg: 'bg-violet-100 dark:bg-violet-950/60',
    iconColor: 'text-violet-600 dark:text-violet-400',
    headerBg: 'bg-violet-50 dark:bg-violet-950/30',
    headerBorder: 'border-violet-200 dark:border-violet-900',
    activeBg: 'bg-violet-50 dark:bg-violet-950/40',
    activeBorder: 'border-l-violet-500',
    dotColor: 'bg-violet-500',
  },
}

// ── Utilities ──────────────────────────────────────────────────

function groupBy<T>(arr: T[], key: ((item: T) => string) | keyof T): Record<string, T[]> {
  return arr.reduce((acc, item) => {
    const k = typeof key === 'function' ? key(item) : String((item as Record<string, unknown>)[key as string] ?? '—')
    ;(acc[k] ??= []).push(item)
    return acc
  }, {} as Record<string, T[]>)
}

function sumField<T>(arr: T[], key: keyof T): number {
  return arr.reduce((a, item) => a + Number((item as Record<string, unknown>)[key as string] ?? 0), 0)
}

// ── Export helpers ─────────────────────────────────────────────

async function exportToPDF(title: string, cols: string[], rows: (string | number)[][], filename: string) {
  const { default: jsPDF }     = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: 'landscape' })
  doc.setFontSize(14); doc.setFont('helvetica', 'bold')
  doc.text(title, 14, 16)
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(100)
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 23)
  autoTable(doc, {
    head: [cols], body: rows as string[][], startY: 28,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [249, 250, 251] },
    margin: { left: 14, right: 14 },
  })
  doc.save(`${filename}.pdf`)
}

function exportToCSV(cols: string[], rows: (string | number)[][], filename: string) {
  const escape = (v: string | number) => {
    const s = String(v ?? '')
    return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [cols.join(','), ...rows.map(r => r.map(escape).join(','))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = `${filename}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

// ── Component ──────────────────────────────────────────────────

export function ReportsClient({ payrollRuns, departments }: Props) {
  const [reportType, setReportType]       = useState<ReportType>('payroll')
  const [payrollRunId, setPayrollRunId]   = useState(payrollRuns[0]?.id ?? '')
  const [deptFilter, setDeptFilter]       = useState('')
  const [dateFrom, setDateFrom]           = useState(() => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10) })
  const [dateTo, setDateTo]               = useState(new Date().toISOString().slice(0, 10))
  const [summaryPeriod, setSummaryPeriod] = useState<'monthly' | 'quarterly' | 'yearly'>('monthly')
  const [summaryYear, setSummaryYear]     = useState(new Date().getFullYear().toString())
  const [headcountView, setHeadcountView] = useState<'department' | 'growth'>('department')
  const [loading, setLoading]             = useState(false)
  const [error, setError]                 = useState<string | null>(null)

  const selected = REPORTS.find(r => r.type === reportType)!
  const cm       = CAT[selected.category]

  const availableYears = [
    ...new Set([
      new Date().getFullYear().toString(),
      ...payrollRuns.map(r => r.start_date.slice(0, 4)),
    ]),
  ].sort().reverse()

  // ── Generate ────────────────────────────────────────────────

  const handleGenerate = async (format: 'pdf' | 'csv') => {
    setLoading(true); setError(null)
    try {
      const supabase = createClient()
      let title = '', filename = '', cols: string[] = [], rows: (string | number)[][] = []

      switch (reportType) {

        case 'payroll': {
          if (!payrollRunId) { setError('Select a payroll run first.'); return }
          let q = supabase.from('payroll_summary').select('*').eq('payroll_run_id', payrollRunId)
          if (deptFilter) q = q.eq('employee_department', deptFilter)
          const { data, error: e } = await q.order('employee_name')
          if (e) throw e
          const run = payrollRuns.find(r => r.id === payrollRunId)
          title    = `Payroll Report: ${run?.start_date} to ${run?.end_date}`
          filename = `payroll-report-${run?.start_date}`
          cols = ['Employee ID', 'Name', 'Department', 'Rate/hr', 'Reg. Hrs', 'OT Hrs', 'Reg. Pay', 'OT Pay', 'Deductions', 'Net Pay', 'Total Pay']
          rows = (data ?? []).map(r => [
            r.employee_code, r.employee_name, r.employee_department ?? '—',
            phpFmt(r.hourly_rate), formatHours(r.regular_hours), formatHours(r.overtime_hours),
            phpFmt(r.regular_pay), phpFmt(r.overtime_pay),
            phpFmt(r.total_deductions), phpFmt(r.net_pay), phpFmt(r.total_pay),
          ])
          break
        }

        case 'payroll_by_dept': {
          if (!payrollRunId) { setError('Select a payroll run first.'); return }
          const { data, error: e } = await supabase.from('payroll_summary').select('*').eq('payroll_run_id', payrollRunId)
          if (e) throw e
          const run    = payrollRuns.find(r => r.id === payrollRunId)
          title        = `Payroll by Department: ${run?.start_date} to ${run?.end_date}`
          filename     = `payroll-by-dept-${run?.start_date}`
          const byDept = groupBy(data ?? [], 'employee_department')
          cols = ['Department', 'Employees', 'Total Pay', 'OT Pay', 'Total Deductions', 'Net Pay']
          rows = Object.entries(byDept).sort().map(([dept, items]) => [
            dept || '—', items.length,
            phpFmt(sumField(items, 'total_pay')),
            phpFmt(sumField(items, 'overtime_pay')),
            phpFmt(sumField(items, 'total_deductions')),
            phpFmt(sumField(items, 'net_pay')),
          ])
          const all = data ?? []
          rows.push(['TOTAL', all.length,
            phpFmt(sumField(all, 'total_pay')),
            phpFmt(sumField(all, 'overtime_pay')),
            phpFmt(sumField(all, 'total_deductions')),
            phpFmt(sumField(all, 'net_pay')),
          ])
          break
        }

        case 'company_summary': {
          const { data, error: e } = await supabase
            .from('payroll_summary')
            .select('payroll_run_id, total_pay, total_deductions, net_pay, start_date')
            .gte('start_date', `${summaryYear}-01-01`)
            .lte('start_date', `${summaryYear}-12-31`)
          if (e) throw e
          if (!data?.length) { setError(`No payroll data for ${summaryYear}.`); return }

          const byRun = groupBy(data, 'payroll_run_id')
          const runTotals = Object.values(byRun).map(items => ({
            start_date:       items[0].start_date,
            total_pay:        sumField(items, 'total_pay'),
            total_deductions: sumField(items, 'total_deductions'),
            net_pay:          sumField(items, 'net_pay'),
          }))

          const periodKey = (d: string) => {
            if (summaryPeriod === 'monthly')   return d.slice(0, 7)
            if (summaryPeriod === 'quarterly') return `Q${Math.ceil(parseInt(d.slice(5, 7)) / 3)} ${d.slice(0, 4)}`
            return d.slice(0, 4)
          }

          const byPeriod = groupBy(runTotals, r => periodKey(r.start_date))
          title    = `Company Payroll Summary (${summaryPeriod}) — ${summaryYear}`
          filename = `company-summary-${summaryPeriod}-${summaryYear}`
          cols = ['Period', 'Runs', 'Total Pay', 'Total Deductions', 'Net Pay Released']
          rows = Object.entries(byPeriod).sort().map(([period, items]) => [
            period, items.length,
            phpFmt(sumField(items, 'total_pay')),
            phpFmt(sumField(items, 'total_deductions')),
            phpFmt(sumField(items, 'net_pay')),
          ])
          rows.push(['TOTAL', runTotals.length,
            phpFmt(runTotals.reduce((a, r) => a + r.total_pay, 0)),
            phpFmt(runTotals.reduce((a, r) => a + r.total_deductions, 0)),
            phpFmt(runTotals.reduce((a, r) => a + r.net_pay, 0)),
          ])
          break
        }

        case 'attendance': {
          let q = supabase.from('attendance_detail').select('*').gte('date', dateFrom).lte('date', dateTo)
          if (deptFilter) q = q.eq('employee_department', deptFilter)
          const { data, error: e } = await q.order('date', { ascending: false }).order('employee_name')
          if (e) throw e
          title    = `Attendance Report: ${dateFrom} to ${dateTo}`
          filename = `attendance-report-${dateFrom}`
          cols = ['Employee ID', 'Name', 'Department', 'Date', 'Time In', 'Time Out', 'Hours', 'Shift', 'Tardiness (min)']
          rows = (data ?? []).map(r => [
            r.employee_code ?? '', r.employee_name, r.employee_department ?? '—',
            r.date, r.time_in?.slice(0, 5) ?? '—', r.time_out?.slice(0, 5) ?? '—',
            r.hours_worked?.toFixed(2) ?? '—', r.shift_name ?? '—', r.tardiness_minutes ?? 0,
          ])
          break
        }

        case 'attendance_summary': {
          let q = supabase.from('attendance_detail').select('*').gte('date', dateFrom).lte('date', dateTo)
          if (deptFilter) q = q.eq('employee_department', deptFilter)
          const { data, error: e } = await q.order('employee_name')
          if (e) throw e
          const byEmp = groupBy(data ?? [], 'employee_code')
          title    = `Attendance Summary: ${dateFrom} to ${dateTo}`
          filename = `attendance-summary-${dateFrom}`
          cols = ['Employee ID', 'Name', 'Department', 'Days Worked', 'Total Hours', 'Late Count', 'Total Late (min)']
          rows = Object.entries(byEmp).sort().map(([, recs]) => {
            const r0 = recs[0]
            return [
              r0.employee_code ?? '', r0.employee_name, r0.employee_department ?? '—',
              recs.length,
              sumField(recs, 'hours_worked').toFixed(2),
              recs.filter(r => (r.tardiness_minutes ?? 0) > 0).length,
              sumField(recs, 'tardiness_minutes'),
            ]
          })
          break
        }

        case 'attendance_trends': {
          let q = supabase.from('attendance_detail').select('*').gte('date', dateFrom).lte('date', dateTo)
          if (deptFilter) q = q.eq('employee_department', deptFilter)
          const { data, error: e } = await q.order('date')
          if (e) throw e
          const byMonth = groupBy(data ?? [], r => r.date.slice(0, 7))
          title    = `Attendance Trends: ${dateFrom} to ${dateTo}`
          filename = `attendance-trends-${dateFrom}`
          cols = ['Month', 'Total Records', 'Late Count', 'Total Late (min)', 'Avg Late (min)', 'Est. OT Hours']
          rows = Object.entries(byMonth).sort().map(([month, recs]) => {
            const lateRecs   = recs.filter(r => (r.tardiness_minutes ?? 0) > 0)
            const totalLate  = sumField(recs, 'tardiness_minutes')
            const estOT      = recs.reduce((a, r) => a + Math.max(0, (r.hours_worked ?? 0) - 8), 0)
            return [
              month, recs.length, lateRecs.length, totalLate,
              lateRecs.length > 0 ? (totalLate / lateRecs.length).toFixed(1) : '0',
              estOT.toFixed(2),
            ]
          })
          break
        }

        case 'headcount': {
          const { data, error: e } = await supabase
            .from('employees_with_department')
            .select('id, name, employee_id, department_name, created_at')
            .order('name')
          if (e) throw e
          const all = data ?? []

          if (headcountView === 'department') {
            title    = 'Headcount by Department'
            filename = 'headcount-by-department'
            const byDept = groupBy(all, 'department_name')
            cols = ['Department', 'Employee Count', '% of Workforce']
            rows = Object.entries(byDept).sort().map(([dept, emps]) => [
              dept || 'Unassigned', emps.length,
              `${((emps.length / all.length) * 100).toFixed(1)}%`,
            ])
            rows.push(['TOTAL', all.length, '100%'])
          } else {
            title    = 'Headcount Growth by Hire Month'
            filename = 'headcount-growth'
            const withDate = all.filter(e => e.created_at)
            const byMonth  = groupBy(withDate, e => e.created_at!.slice(0, 7))
            let cumulative = 0
            cols = ['Hire Month', 'New Hires', 'Cumulative Total']
            rows = Object.entries(byMonth).sort().map(([month, emps]) => {
              cumulative += emps.length
              return [month, emps.length, cumulative]
            })
          }
          break
        }
      }

      if (format === 'pdf') await exportToPDF(title, cols, rows, filename)
      else exportToCSV(cols, rows, filename)

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setLoading(false)
    }
  }

  // ── Render ──────────────────────────────────────────────────

  const categories: Category[] = ['Payroll', 'Attendance', 'Workforce']

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

      {/* ── Left: Report catalog ── */}
      <div className="lg:col-span-1 space-y-5">
        {categories.map(cat => {
          const meta      = CAT[cat]
          const catReports = REPORTS.filter(r => r.category === cat)
          return (
            <div key={cat}>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground px-1 mb-1.5">
                {cat}
              </p>
              <div className="space-y-0.5">
                {catReports.map(report => {
                  const Icon     = report.icon
                  const isActive = reportType === report.type
                  return (
                    <button
                      key={report.type}
                      onClick={() => { setReportType(report.type); setError(null) }}
                      className={cn(
                        'w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-lg border-l-2 transition-all',
                        isActive
                          ? `${meta.activeBg} ${meta.activeBorder}`
                          : 'border-l-transparent hover:bg-muted/50'
                      )}
                    >
                      <div className={cn('mt-0.5 flex-none w-7 h-7 rounded-md flex items-center justify-center', meta.iconBg)}>
                        <Icon className={cn('w-3.5 h-3.5', meta.iconColor)} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={cn('text-sm font-medium leading-tight', isActive ? meta.iconColor : 'text-foreground')}>
                          {report.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                          {report.description}
                        </p>
                      </div>
                      {isActive && <ChevronRight className={cn('mt-1 flex-none w-3.5 h-3.5', meta.iconColor)} />}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* ── Right: Config + export ── */}
      <div className="lg:col-span-2 space-y-4">

        {/* Header card */}
        <div className={cn('rounded-xl border p-4 flex items-center gap-3', cm.headerBg, cm.headerBorder)}>
          <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-none', cm.iconBg)}>
            {(() => { const Icon = selected.icon; return <Icon className={cn('w-5 h-5', cm.iconColor)} /> })()}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-sm">{selected.title}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{selected.description}</p>
          </div>
          <Badge variant="outline" className={cn('flex-none text-xs', cm.iconColor)}>
            {selected.category}
          </Badge>
        </div>

        {/* Filters */}
        <div className="rounded-xl border bg-card p-5 space-y-4">
          <p className="text-sm font-medium">Filters</p>

          {/* Payroll run */}
          {(reportType === 'payroll' || reportType === 'payroll_by_dept') && (
            <div>
              <Label className="mb-1.5 block text-xs">Payroll Run *</Label>
              <select value={payrollRunId} onChange={e => setPayrollRunId(e.target.value)}
                className="w-full border border-input rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring">
                <option value="">— Select payroll run —</option>
                {payrollRuns.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.start_date} – {r.end_date} ({r.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Date range */}
          {(reportType === 'attendance' || reportType === 'attendance_summary' || reportType === 'attendance_trends') && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="mb-1.5 block text-xs">From</Label>
                <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                  className="w-full border border-input rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring" />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs">To</Label>
                <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                  className="w-full border border-input rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring" />
              </div>
            </div>
          )}

          {/* Company summary period */}
          {reportType === 'company_summary' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="mb-1.5 block text-xs">Year</Label>
                <select value={summaryYear} onChange={e => setSummaryYear(e.target.value)}
                  className="w-full border border-input rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring">
                  {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
              <div>
                <Label className="mb-1.5 block text-xs">Grouping</Label>
                <select value={summaryPeriod} onChange={e => setSummaryPeriod(e.target.value as typeof summaryPeriod)}
                  className="w-full border border-input rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring">
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
            </div>
          )}

          {/* Headcount view toggle */}
          {reportType === 'headcount' && (
            <div>
              <Label className="mb-1.5 block text-xs">View</Label>
              <div className="grid grid-cols-2 gap-2">
                {(['department', 'growth'] as const).map(v => (
                  <button
                    key={v}
                    onClick={() => setHeadcountView(v)}
                    className={cn(
                      'py-2 px-3 text-sm rounded-lg border-l-2 font-medium transition-all',
                      headcountView === v
                        ? `${cm.activeBg} ${cm.activeBorder} ${cm.iconColor}`
                        : 'border-l-transparent border border-border hover:bg-muted/50 text-muted-foreground'
                    )}
                  >
                    {v === 'department' ? 'By Department' : 'Hire Growth'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Department filter */}
          {(reportType === 'payroll' || reportType === 'attendance' ||
            reportType === 'attendance_summary' || reportType === 'attendance_trends') && (
            <div>
              <Label className="mb-1.5 block text-xs">Department</Label>
              <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)}
                className="w-full border border-input rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring">
                <option value="">All Departments</option>
                {departments.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
              </select>
            </div>
          )}
        </div>

        {error && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Export buttons */}
        <div className="grid grid-cols-2 gap-3">
          <Button onClick={() => handleGenerate('pdf')} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            Export PDF
          </Button>
          <Button variant="outline" onClick={() => handleGenerate('csv')} disabled={loading} className="gap-2">
            <FileDown className="w-4 h-4" />
            Export CSV
          </Button>
        </div>

        {/* What's included */}
        <div className="rounded-xl border bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-3">
            What&apos;s included
          </p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            {selected.includes.map(item => (
              <li key={item} className="flex items-center gap-2 text-xs text-foreground">
                <span className={cn('w-1.5 h-1.5 rounded-full flex-none', cm.dotColor)} />
                {item}
              </li>
            ))}
          </ul>
        </div>

      </div>
    </div>
  )
}
