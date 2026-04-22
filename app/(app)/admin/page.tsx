import { createClient } from '@/lib/supabase/server'
import { PageHeader, SectionCard } from '@/components/ui/shared'
import { ShieldCheck, Database, Clock } from 'lucide-react'

export default async function AdminPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  const [
    { count: employeeCount },
    { count: attendanceCount },
    { count: payrollRunCount },
    { data: settings },
  ] = await Promise.all([
    supabase.from('employees').select('*', { count: 'exact', head: true }),
    supabase.from('attendance').select('*', { count: 'exact', head: true }),
    supabase.from('payroll_runs').select('*', { count: 'exact', head: true }),
    supabase.from('settings').select('*').single(),
  ])

  return (
    <div>
      <PageHeader
        title="Admin"
        description="System information and administrative tools"
      />

      <div className="space-y-5 max-w-4xl">
        {/* Admin Session */}
        <SectionCard title="Admin Session">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900">{user?.email ?? 'Not signed in'}</p>
              <p className="text-xs text-gray-500">Administrator · {user?.id?.slice(0, 8)}...</p>
            </div>
            <span className="ml-auto text-xs bg-green-50 text-green-700 border border-green-200 px-2 py-1 rounded-full font-medium">
              Active
            </span>
          </div>
        </SectionCard>

        {/* Database Stats */}
        <SectionCard title="Database Stats" description="Current record counts">
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Employees', value: employeeCount ?? 0, icon: '👤' },
              { label: 'Attendance Records', value: attendanceCount ?? 0, icon: '🕐' },
              { label: 'Payroll Runs', value: payrollRunCount ?? 0, icon: '💰' },
            ].map((stat) => (
              <div key={stat.label} className="bg-gray-50 rounded-lg p-4 text-center">
                <div className="text-2xl mb-1">{stat.icon}</div>
                <p className="text-xl font-bold text-gray-900">{stat.value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Active Settings Summary */}
        {settings && (
          <SectionCard title="Active Configuration" description="Current system settings at a glance">
            <div className="space-y-2 text-sm">
              {[
                { label: 'Default Hourly Rate', value: `₱${settings.default_hourly_rate}/hr` },
                { label: 'Regular Hours/Day', value: `${settings.regular_hours_per_day} hrs` },
                { label: 'Overtime', value: settings.enable_overtime ? `Enabled (${settings.overtime_multiplier}×)` : 'Disabled' },
                { label: 'Payroll Frequency', value: settings.payroll_frequency },
                { label: 'Payroll Period', value: `${settings.payroll_period_days} days` },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                  <span className="text-gray-500">{row.label}</span>
                  <span className="font-medium text-gray-900">{row.value}</span>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        {/* System Info */}
        <SectionCard title="System Info">
          <div className="space-y-2 text-sm">
            {[
              { label: 'App Version', value: '1.0.0 MVP' },
              { label: 'Framework', value: 'Next.js 14 (App Router)' },
              { label: 'Database', value: 'Supabase PostgreSQL' },
              { label: 'Auth', value: 'Supabase Auth (Admin only)' },
              { label: 'Payroll Mode', value: 'Hourly-based' },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                <span className="text-gray-500">{row.label}</span>
                <span className="font-medium text-gray-700 font-mono text-xs">{row.value}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  )
}
