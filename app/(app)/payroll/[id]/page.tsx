import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { PageHeader, StatusBadge } from '@/components/ui/shared'
import { formatCurrency, formatHours } from '@/lib/payroll'
import { ArrowLeft, Lock } from 'lucide-react'
import Link from 'next/link'
import { PayrollApproveButton } from '../PayrollApproveButton'
import { PayrollDeleteButton } from '../PayrollDeleteButton'
import { RoleGuard } from '@/components/auth/role-guard'
import { RecurringDeduction } from '@/types'
import { ManualDeductionDialog } from '../ManualDeductionDialog'
import { DeptFilter } from '../DeptFilter'
import { ApplyRecurringButton } from '../ApplyRecurringButton'

export default async function PayrollRunPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ dept?: string }>
}) {
  const { id } = await params
  const { dept } = await searchParams
  const supabase = await createClient()

  const { data: run } = await supabase
    .from('payroll_runs')
    .select('*')
    .eq('id', id)
    .single()

  if (!run) notFound()

  let query = supabase
    .from('payroll_summary')
    .select('*')
    .eq('payroll_run_id', id)
    .order('employee_name')

  if (dept) {
    query = query.eq('employee_department_id', dept)
  }

  const { data: items } = await query

  const employeeIds = (items ?? []).map((i) => i.employee_id)

  const { data: fullAttendance } = await supabase
    .from('attendance')
    .select('employee_id, tardiness_minutes')
    .gte('date', run.start_date)
    .lte('date', run.end_date)
    .in('employee_id', employeeIds.length > 0 ? employeeIds : ['00000000-0000-0000-0000-000000000000'])

  const tardinessMap: Record<string, number> = {}
  for (const rec of fullAttendance ?? []) {
    tardinessMap[rec.employee_id] = (tardinessMap[rec.employee_id] ?? 0) + (rec.tardiness_minutes ?? 0)
  }

  // Fetch departments for the filter selector
  const { data: departments } = await supabase
    .from('departments')
    .select('id, name')
    .order('name')

  // Pre-fetch recurring deductions for each employee (draft only)
  const isDraft = run.status === 'draft'
  const recurringByEmployee: Record<string, RecurringDeduction[]> = {}

  if (isDraft && employeeIds.length > 0) {
    const { data: recurring } = await supabase
      .from('employee_recurring_deductions')
      .select('*')
      .in('employee_id', employeeIds)
      .eq('is_active', true)
      .order('created_at')

    for (const row of recurring ?? []) {
      if (!recurringByEmployee[row.employee_id]) {
        recurringByEmployee[row.employee_id] = []
      }
      recurringByEmployee[row.employee_id].push(row as RecurringDeduction)
    }
  }

  const totals = (items ?? []).reduce(
    (acc, item) => ({
      regular_hours:              acc.regular_hours              + item.regular_hours,
      overtime_hours:             acc.overtime_hours             + item.overtime_hours,
      sunday_hours:               acc.sunday_hours               + (item.sunday_hours  ?? 0),
      sunday_pay:                 acc.sunday_pay                 + (item.sunday_pay    ?? 0),
      holiday_hours:              acc.holiday_hours              + (item.holiday_hours ?? 0),
      holiday_pay:                acc.holiday_pay                + (item.holiday_pay   ?? 0),
      regular_pay:                acc.regular_pay                + item.regular_pay,
      overtime_pay:               acc.overtime_pay               + item.overtime_pay,
      gross_pay:                  acc.gross_pay                  + item.gross_pay,
      philhealth_ee:              acc.philhealth_ee              + item.philhealth_ee,
      sss_ee:                     acc.sss_ee                     + item.sss_ee,
      pagibig_ee:                 acc.pagibig_ee                 + item.pagibig_ee,
      withholding_tax:            acc.withholding_tax            + item.withholding_tax,
      total_mandatory_deductions: acc.total_mandatory_deductions + item.total_mandatory_deductions,
      manual_deductions:          acc.manual_deductions          + item.manual_deductions,
      total_deductions:           acc.total_deductions           + item.total_deductions,
      net_pay:                    acc.net_pay                    + item.net_pay,
    }),
    {
      regular_hours: 0, overtime_hours: 0, sunday_hours: 0, sunday_pay: 0,
      holiday_hours: 0, holiday_pay: 0, regular_pay: 0, overtime_pay: 0,
      gross_pay: 0, philhealth_ee: 0, sss_ee: 0, pagibig_ee: 0,
      withholding_tax: 0, total_mandatory_deductions: 0,
      manual_deductions: 0, total_deductions: 0, net_pay: 0,
    }
  )

  const hasSunday  = totals.sunday_hours  > 0
  const hasHoliday = totals.holiday_hours > 0

  const totalTardinessMinutes = Object.values(tardinessMap).reduce((s, v) => s + v, 0)

  return (
    <div>
      <div className="mb-6">
        <Link href="/payroll" className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ArrowLeft className="w-4 h-4" />
          Back to Payroll
        </Link>
        <PageHeader
          title={`Payroll: ${run.start_date} — ${run.end_date}`}
          description={`${items?.length ?? 0} employees · Created ${new Date(run.created_at).toLocaleDateString()}`}
        >
          <div className="flex items-center gap-2">
            <StatusBadge status={run.status} />
            {isDraft && (
              <RoleGuard allowedRoles={['Moderator', 'Admin', 'User']}>
                <ApplyRecurringButton payrollRunId={run.id} />
                <PayrollDeleteButton id={run.id} />
                <PayrollApproveButton id={run.id} />
              </RoleGuard>
            )}
          </div>
        </PageHeader>
      </div>

      {/* Approved Banner */}
      {!isDraft && (
        <div className="mb-5 bg-green-50 border border-green-200 rounded-xl px-5 py-4 flex items-center gap-3">
          <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4 text-green-700" />
          </div>
          <div>
            <p className="text-sm font-semibold text-green-800">Payroll Approved & Locked</p>
            <p className="text-xs text-green-600 mt-0.5">
              Approved by {run.approved_by} on{' '}
              {run.approved_at ? new Date(run.approved_at).toLocaleString() : '—'}
            </p>
          </div>
        </div>
      )}

      {/* Tardiness notice */}
      {totalTardinessMinutes > 0 && (
        <div className="mb-5 bg-red-50 border border-red-200 rounded-xl px-5 py-3 flex items-center gap-3">
          <span className="text-lg">⏱</span>
          <div>
            <p className="text-sm font-semibold text-red-800">
              Tardiness deductions applied — {totalTardinessMinutes} total minutes across all employees
            </p>
            <p className="text-xs text-red-600 mt-0.5">
              Hours worked have been reduced by tardiness before computing pay.
            </p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-7 gap-3 mb-6">
        {[
          { label: 'Employees',        value: items?.length ?? 0 },
          { label: 'Regular Hours',    value: formatHours(totals.regular_hours) },
          { label: 'Overtime Hours',   value: formatHours(totals.overtime_hours) },
          { label: 'Total Tardiness',  value: totalTardinessMinutes > 0 ? `${totalTardinessMinutes} min` : 'None' },
          { label: 'Gross Payroll',    value: formatCurrency(totals.gross_pay) },
          { label: 'Total Deductions', value: formatCurrency(totals.total_deductions) },
          { label: 'Net Payroll',      value: formatCurrency(totals.net_pay), highlight: true },
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-xl border p-4 ${card.highlight ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-200'}`}
          >
            <p className={`text-xs font-medium mb-1 ${card.highlight ? 'text-blue-100' : 'text-gray-500'}`}>
              {card.label}
            </p>
            <p className={`text-lg font-bold ${card.highlight ? 'text-white' : 'text-gray-900'}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Department Filter */}
      <div className="mb-4">
        <DeptFilter departments={departments ?? []} selectedDept={dept} />
      </div>

      {/* Payroll Breakdown Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Payroll Breakdown</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Effective hours = hours worked − tardiness · Net Pay = Gross Pay − All Deductions
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-xs">
                <th className="text-left px-4 py-3 font-medium text-gray-500">Employee</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">Rate/hr</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">Tardiness</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">Reg. Hrs</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">OT Hrs</th>
                {hasSunday  && <th className="text-right px-4 py-3 font-medium text-amber-600 bg-amber-50/60">Sun. Pay</th>}
                {hasHoliday && <th className="text-right px-4 py-3 font-medium text-red-600   bg-red-50/60">Hol. Pay</th>}
                <th className="text-right px-4 py-3 font-medium text-gray-500">Gross Pay</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500 bg-red-50">PhilHealth</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500 bg-red-50">SSS</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500 bg-red-50">Pag-IBIG</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500 bg-red-50">Tax</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500 bg-orange-50">Other Ded.</th>
                <th className="text-right px-4 py-3 font-medium text-gray-900 bg-blue-50">Net Pay</th>
                {isDraft && <th className="px-4 py-3 bg-gray-50"></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {(items ?? []).map((item) => {
                const empTardiness = tardinessMap[item.employee_id] ?? 0
                return (
                  <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-gray-900">{item.employee_name}</p>
                      <p className="text-xs text-gray-400">{item.employee_department ?? '—'}</p>
                    </td>
                    <td className="px-4 py-3.5 text-right text-gray-500 text-xs">
                      {formatCurrency(item.hourly_rate)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {empTardiness > 0 ? (
                        <span className="text-red-600 text-xs font-semibold">−{empTardiness} min</span>
                      ) : (
                        <span className="text-emerald-600 text-xs">✓</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right text-gray-700">{formatHours(item.regular_hours)}</td>
                    <td className="px-4 py-3.5 text-right">
                      {item.overtime_hours > 0 ? (
                        <span className="text-orange-600 font-medium">{formatHours(item.overtime_hours)}</span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    {hasSunday && (
                      <td className="px-4 py-3.5 text-right text-amber-700 text-xs bg-amber-50/20">
                        {(item.sunday_pay ?? 0) > 0 ? (
                          <span className="font-medium">{formatCurrency(item.sunday_pay ?? 0)}</span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                    )}
                    {hasHoliday && (
                      <td className="px-4 py-3.5 text-right text-red-700 text-xs bg-red-50/20">
                        {(item.holiday_pay ?? 0) > 0 ? (
                          <span className="font-medium">{formatCurrency(item.holiday_pay ?? 0)}</span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3.5 text-right text-gray-700 font-medium">
                      {formatCurrency(item.gross_pay)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-red-600 text-xs bg-red-50/30">
                      {item.philhealth_ee > 0 ? `−${formatCurrency(item.philhealth_ee)}` : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-right text-red-600 text-xs bg-red-50/30">
                      {item.sss_ee > 0 ? `−${formatCurrency(item.sss_ee)}` : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-right text-red-600 text-xs bg-red-50/30">
                      {item.pagibig_ee > 0 ? `−${formatCurrency(item.pagibig_ee)}` : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-right text-red-600 text-xs bg-red-50/30">
                      {item.withholding_tax > 0 ? `−${formatCurrency(item.withholding_tax)}` : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-right text-orange-600 text-xs bg-orange-50/20">
                      {item.manual_deductions > 0 ? `−${formatCurrency(item.manual_deductions)}` : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-gray-900 bg-blue-50/30">
                      {formatCurrency(item.net_pay)}
                    </td>
                    {isDraft && (
                      <td className="px-4 py-3.5 bg-gray-50/50">
                        <RoleGuard allowedRoles={['Moderator', 'Admin']}>
                          <ManualDeductionDialog
                            payrollRunId={run.id}
                            employeeId={item.employee_id}
                            employeeName={item.employee_name}
                            recurringDeductions={recurringByEmployee[item.employee_id] ?? []}
                          />
                        </RoleGuard>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-200 bg-gray-50">
                <td className="px-4 py-3 font-semibold text-gray-700" colSpan={2}>Totals</td>
                <td className="px-4 py-3 text-right text-xs">
                  {totalTardinessMinutes > 0 && (
                    <span className="text-red-500 font-semibold">−{totalTardinessMinutes} min</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-gray-700">{formatHours(totals.regular_hours)}</td>
                <td className="px-4 py-3 text-right font-semibold text-orange-600">{formatHours(totals.overtime_hours)}</td>
                {hasSunday  && <td className="px-4 py-3 text-right font-semibold text-amber-700 text-xs bg-amber-50/20">{formatCurrency(totals.sunday_pay)}</td>}
                {hasHoliday && <td className="px-4 py-3 text-right font-semibold text-red-700   text-xs bg-red-50/20">{formatCurrency(totals.holiday_pay)}</td>}
                <td className="px-4 py-3 text-right font-semibold text-gray-700">{formatCurrency(totals.gross_pay)}</td>
                <td className="px-4 py-3 text-right font-semibold text-red-600 text-xs">{formatCurrency(totals.philhealth_ee)}</td>
                <td className="px-4 py-3 text-right font-semibold text-red-600 text-xs">{formatCurrency(totals.sss_ee)}</td>
                <td className="px-4 py-3 text-right font-semibold text-red-600 text-xs">{formatCurrency(totals.pagibig_ee)}</td>
                <td className="px-4 py-3 text-right font-semibold text-red-600 text-xs">{formatCurrency(totals.withholding_tax)}</td>
                <td className="px-4 py-3 text-right font-semibold text-orange-600 text-xs">{formatCurrency(totals.manual_deductions)}</td>
                <td className="px-4 py-3 text-right font-bold text-blue-700 text-base bg-blue-50/30">{formatCurrency(totals.net_pay)}</td>
                {isDraft && <td className="px-4 py-3 bg-gray-50/50" />}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  )
}
