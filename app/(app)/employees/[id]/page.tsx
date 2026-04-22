import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Mail, Briefcase, DollarSign, Building2, CreditCard, Calendar, IdCard } from 'lucide-react'

import { createClient } from '@/lib/supabase/server'
import { PageHeader, SectionCard, StatusBadge } from '@/components/ui/shared'
import { formatCurrency, formatHours } from '@/lib/payroll'
import { EditEmployeeForm } from '../EditEmployeeForm'

export default async function EmployeeProfilePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const [
    { data: employee },
    { data: departments },
  ] = await Promise.all([
    supabase.from('employees').select('*, departments(id, name)').eq('id', id).single(),
    supabase.from('departments').select('*').order('name'),
  ])

  if (!employee) notFound()

  // Fetch recent attendance and payroll history
  const [{ data: attendance }, { data: payrollItems }] = 
  await Promise.all([
    supabase.from('attendance').select('*').eq('employee_id', id).order('date', { ascending: false }).limit(10),

    supabase.from('payroll_summary').select('*').eq('employee_uuid', id).order('start_date', { ascending: false }).limit(5),
  ])

  const totalEarnings = payrollItems?.reduce((sum, i) => sum + i.total_pay, 0) ?? 0
  const deptName = (employee as typeof employee & { departments?: { name: string } | null }).departments?.name ?? employee.department ?? null

  return (
    <div>
      <div className="mb-6">
        <Link href="/employees" className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ArrowLeft className="w-4 h-4" /> Back to Employees
        </Link>
        <PageHeader title={employee.name} description={`${employee.employee_id} · Employee Profile`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Left sidebar ── */}
        <div className="space-y-4">
          <SectionCard>
            <div className="text-center mb-5">
              <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-3">
                <span className="text-xl font-bold text-blue-700">
                  {employee.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                </span>
              </div>
              <h2 className="font-semibold text-gray-900">{employee.name}</h2>
              <p className="text-sm text-gray-500">{employee.position || 'No position set'}</p>
              <p className="text-xs font-mono text-gray-400 mt-1">{employee.employee_id}</p>
              {deptName && (
                <span className="mt-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                  {deptName}
                </span>
              )}
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2.5 text-gray-600">
                <Mail className="w-4 h-4 text-gray-400 flex-shrink-0" />
                <span className="truncate">{employee.email}</span>
              </div>
              {deptName && (
                <div className="flex items-center gap-2.5 text-gray-600">
                  <Building2 className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  <span>{deptName}</span>
                </div>
              )}
              {employee.position && (
                <div className="flex items-center gap-2.5 text-gray-600">
                  <Briefcase className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  <span>{employee.position}</span>
                </div>
              )}
              <div className="flex items-center gap-2.5 text-gray-600">
                <DollarSign className="w-4 h-4 text-gray-400 flex-shrink-0" />
                <span className="font-medium">{formatCurrency(employee.hourly_rate)}/hr</span>
              </div>
              {employee.birth_day && (
                <div className="flex items-center gap-2.5 text-gray-600">
                  <Calendar className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  <span>{new Date(employee.birth_day).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                </div>
              )}
            </div>

            {/* Government IDs */}
            {(employee.sss_number || employee.philhealth_number || employee.pagibig_number || employee.tin_id) && (
              <div className="mt-4 pt-4 border-t border-gray-100 space-y-2">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Government IDs</p>
                {employee.sss_number && (
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <IdCard className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-gray-400">SSS:</span>
                    <span className="font-mono">{employee.sss_number}</span>
                  </div>
                )}
                {employee.philhealth_number && (
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <IdCard className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-gray-400">PhilHealth:</span>
                    <span className="font-mono">{employee.philhealth_number}</span>
                  </div>
                )}
                {employee.pagibig_number && (
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <IdCard className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-gray-400">Pag-IBIG:</span>
                    <span className="font-mono">{employee.pagibig_number}</span>
                  </div>
                )}
                {employee.tin_id && (
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <CreditCard className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-gray-400">TIN:</span>
                    <span className="font-mono">{employee.tin_id}</span>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 pt-4 border-t border-gray-100 text-xs text-gray-400">
              Joined {new Date(employee.created_at).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          </SectionCard>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-xl font-bold text-gray-900">{attendance?.length ?? 0}</p>
              <p className="text-xs text-gray-500 mt-0.5">Days Logged</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-lg font-bold text-emerald-600">{formatCurrency(totalEarnings)}</p>
              <p className="text-xs text-gray-500 mt-0.5">Total Earned</p>
            </div>
          </div>
        </div>

        {/* ── Right: edit + history ── */}
        <div className="lg:col-span-2 space-y-5">
          <EditEmployeeForm employee={employee} departments={departments ?? []} />

          <SectionCard title="Recent Attendance">
            {(!attendance || attendance.length === 0) ? (
              <p className="text-sm text-gray-500 text-center py-4">No attendance records found.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left pb-2 text-xs font-medium text-gray-500">Date</th>
                    <th className="text-left pb-2 text-xs font-medium text-gray-500">Time In</th>
                    <th className="text-left pb-2 text-xs font-medium text-gray-500">Time Out</th>
                    <th className="text-right pb-2 text-xs font-medium text-gray-500">Tardiness</th>
                    <th className="text-right pb-2 text-xs font-medium text-gray-500">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {attendance.map((rec) => (
                    <tr key={rec.id}>
                      <td className="py-2 text-gray-700 tabular-nums">{rec.date}</td>
                      <td className="py-2 text-gray-500 font-mono tabular-nums">{rec.time_in?.slice(0, 5)}</td>
                      <td className="py-2 text-gray-500 font-mono tabular-nums">{rec.time_out?.slice(0, 5) ?? '—'}</td>
                      <td className="py-2 text-right">
                        {rec.tardiness_minutes > 0
                          ? <span className="text-xs text-red-600 font-semibold">−{rec.tardiness_minutes} min</span>
                          : <span className="text-xs text-emerald-600">✓</span>}
                      </td>
                      <td className="py-2 text-right font-medium tabular-nums">
                        {rec.hours_worked != null ? formatHours(rec.hours_worked) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </SectionCard>

          <SectionCard title="Payroll History">
            {(!payrollItems || payrollItems.length === 0) ? (
              <p className="text-sm text-gray-500 text-center py-4">No payroll records found.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left pb-2 text-xs font-medium text-gray-500">Period</th>
                    <th className="text-right pb-2 text-xs font-medium text-gray-500">Regular</th>
                    <th className="text-right pb-2 text-xs font-medium text-gray-500">OT</th>
                    <th className="text-right pb-2 text-xs font-medium text-gray-500">Total</th>
                    <th className="text-right pb-2 text-xs font-medium text-gray-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {payrollItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 text-gray-700 text-xs tabular-nums">{item.start_date} – {item.end_date}</td>
                      <td className="py-2 text-right text-gray-500 tabular-nums">{formatHours(item.regular_hours)}</td>
                      <td className="py-2 text-right text-gray-500 tabular-nums">{formatHours(item.overtime_hours)}</td>
                      <td className="py-2 text-right font-semibold text-gray-900 tabular-nums">{formatCurrency(item.total_pay)}</td>
                      <td className="py-2 text-right"><StatusBadge status={item.payroll_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  )
}
