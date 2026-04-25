import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/ui/shared'
import { PayslipClient } from './PayslipClient'

export default async function PayslipPage() {
  const supabase = await createClient()

  const [
    { data: payrollRuns },
    { data: employees },
    { data: settings },
    { data: departments },
  ] = await Promise.all([
    supabase.from('payroll_runs').select('id, start_date, end_date, status').order('created_at', { ascending: false }).limit(20),
    supabase.from('employees').select('id, name, employee_id, position, department, department_id, sss_number, philhealth_number, pagibig_number, tin_id').order('name'),
    supabase.from('settings').select('*').single(),
    supabase.from('departments').select('*'),
  ])

  return (
    <div>
      <div className="print:hidden">
        <PageHeader
          title="Payslip Generator"
          description="Generate individual or bulk payslips by department"
        />
      </div>
      <PayslipClient
        payrollRuns={payrollRuns ?? []}
        employees={employees ?? []}
        departmentData={departments ?? []}
        companyName={settings?.company_name ?? 'My Company'}
        companyAddress={settings?.company_address ?? ''}
        companyEmail={settings?.company_email ?? ''}
      />
    </div>
  )
}
