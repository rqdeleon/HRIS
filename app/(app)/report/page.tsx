import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/ui/shared'
import { ReportsClient } from './ReportsClient'

export default async function ReportsPage() {
  const supabase = await createClient()

  const [
    { data: payrollRuns },
    { data: departments },
    { data: employees },
  ] = await Promise.all([
    supabase.from('payroll_runs').select('id, start_date, end_date, status, created_at').order('created_at', { ascending: false }),
    supabase.from('departments').select('*').order('name'),
    supabase.from('employees').select('id, name, employee_id').order('name'),
  ])

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Generate and export payroll and attendance reports"
      />
      <ReportsClient
        payrollRuns={payrollRuns ?? []}
        departments={departments ?? []}
        employees={employees ?? []}
      />
    </div>
  )
}
