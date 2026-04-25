import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/ui/shared'
import { ReportsClient } from './ReportsClient'

export default async function ReportsPage() {
  const supabase = await createClient()

  const [
    { data: payrollRuns },
    { data: departments },
  ] = await Promise.all([
    supabase.from('payroll_runs').select('id, start_date, end_date, status, created_at').order('created_at', { ascending: false }),
    supabase.from('departments').select('*').order('name'),
  ])

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Generate and export payroll, attendance, and workforce reports"
      />
      <ReportsClient
        payrollRuns={payrollRuns ?? []}
        departments={departments ?? []}
      />
    </div>
  )
}
