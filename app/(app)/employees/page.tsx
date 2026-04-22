import { createClient } from '@/lib/supabase/server'
import { EmployeeClient } from './components/client'

export default async function EmployeesPage() {
  const supabase = await createClient()

  const [
    { data: employees, error },
    { data: departments },
  ] = await Promise.all([
    supabase
      .from('employees')
      .select('*, departments(id, name)')
      .order('name', { ascending: true }),
    supabase.from('departments').select('*').order('name'),
  ])

  if (error) {
    return <p className="text-red-500 text-sm p-4">Error loading employees: {error.message}</p>
  }

  // Compute next employee ID server-side so the form can pre-fill it
  const maxNum = (employees ?? []).reduce((max, e) => {
    const match = e.employee_id?.match(/^EMP-(\d+)$/)
    if (match) return Math.max(max, parseInt(match[1], 10))
    return max
  }, 0)
  const nextEmployeeId = `EMP-${String(maxNum + 1).padStart(6, '0')}`

  return (
    <div>
      <EmployeeClient
        employees={employees ?? []}
        departments={departments ?? []}
        nextEmployeeId={nextEmployeeId}
      />
    </div>
  )
}
