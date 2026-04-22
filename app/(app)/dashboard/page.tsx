import Link from 'next/link'

import { PageHeader, KPICard } from '@/components/ui/shared'
import { Users, Clock, DollarSign, FileText, TrendingUp } from 'lucide-react'
import { formatCurrency } from '@/lib/payroll'
import { DashboardCharts } from './DashboardCharts'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  const supabase = await createClient()

  const [
    { count: employeeCount },
    { data: latestRun },
    { data: payrollRuns },
    { data: deptCounts },
    { data: tardinessCounts },
    { data: upcomingBirthdays },
  ] = await Promise.all([
    supabase.from('employees').select('*', { count: 'exact', head: true }),
    supabase.from('payroll_runs').select('id, start_date, end_date, status').order('created_at', { ascending: false }).limit(1).single(),
    supabase.from('payroll_runs').select('id, start_date, end_date, status, created_at').order('created_at', { ascending: false }).limit(5),
    supabase.rpc('get_employees_per_department'),
    supabase.rpc('get_tardiness_per_department'),
    supabase.rpc('get_upcoming_birthdays'),
  ])

  let totalHours = 0
  let totalPayroll = 0

  if (latestRun) {
    const { data: items } = await supabase
      .from('payroll_items')
      .select('regular_hours, overtime_hours, total_pay')
      .eq('payroll_run_id', latestRun.id)

    if (items) {
      totalHours   = items.reduce((s, i) => s + i.regular_hours + i.overtime_hours, 0)
      totalPayroll = items.reduce((s, i) => s + i.total_pay, 0)
    }
  }

  return (
    <div>
      <PageHeader title="Dashboard" description="Overview of your HR & payroll operations" />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <KPICard title="Total Employees" value={employeeCount ?? 0} subtitle="Active employees" icon={Users} iconColor="text-blue-600" />
        <KPICard title="Total Hours" value={`${totalHours.toFixed(1)} hrs`}
          subtitle={latestRun ? `${latestRun.start_date} – ${latestRun.end_date}` : 'No payroll run yet'} icon={Clock} iconColor="text-indigo-600" />
        <KPICard title="Payroll Amount" value={formatCurrency(totalPayroll)} subtitle="Latest payroll run" icon={DollarSign} iconColor="text-emerald-600" />
        <KPICard title="Payroll Runs" value={payrollRuns?.length ?? 0} subtitle="Recent runs" icon={FileText} iconColor="text-orange-600" />
      </div>

      {/* Charts row */}
      <DashboardCharts
        deptCounts={deptCounts ?? []}
        tardinessCounts={tardinessCounts ?? []}
        upcomingBirthdays={upcomingBirthdays ?? []}
      />

      {/* Recent Payroll Runs */}
      <div className="bg-white rounded-xl border border-gray-200 mt-6">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Recent Payroll Runs</h2>
          <Link href="/payroll" className="text-sm text-blue-600 hover:underline">View all →</Link>
        </div>
        <div className="divide-y divide-gray-50">
          {(!payrollRuns || payrollRuns.length === 0) ? (
            <div className="p-8 text-center text-sm text-gray-500">
              No payroll runs yet.{' '}
              <Link href="/payroll" className="text-blue-600 hover:underline">Create your first payroll run →</Link>
            </div>
          ) : (
            payrollRuns.map((run) => (
              <Link key={run.id} href={`/payroll/${run.id}`}
                className="flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition-colors">
                <div>
                  <p className="text-sm font-medium text-gray-900">{run.start_date} — {run.end_date}</p>
                  <p className="text-xs text-gray-400 mt-0.5">Created {new Date(run.created_at).toLocaleDateString()}</p>
                </div>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${run.status === 'approved' ? 'bg-green-50 text-green-700' : 'bg-yellow-50 text-yellow-700'}`}>
                  {run.status === 'approved' ? 'Approved' : 'Draft'}
                </span>
              </Link>
            ))
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { href: '/attendance', icon: Clock, label: 'Upload Attendance', sub: 'Import CSV file', color: 'blue' },
          { href: '/payroll',    icon: DollarSign, label: 'Generate Payroll', sub: 'Create new payroll run', color: 'emerald' },
          { href: '/employees',  icon: Users, label: 'Manage Employees', sub: 'Add or update staff', color: 'indigo' },
        ].map(({ href, icon: Icon, label, sub, color }) => (
          <Link key={href} href={href}
            className={`bg-white rounded-xl border border-gray-200 p-4 hover:border-${color}-300 hover:shadow-sm transition-all group`}>
            <div className={`w-8 h-8 bg-${color}-50 rounded-lg flex items-center justify-center mb-3 group-hover:bg-${color}-100 transition-colors`}>
              <Icon className={`w-4 h-4 text-${color}-600`} />
            </div>
            <p className="font-medium text-gray-900 text-sm">{label}</p>
            <p className="text-xs text-gray-500 mt-0.5">{sub}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
