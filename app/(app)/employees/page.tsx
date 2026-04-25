import { createClient } from '@/lib/supabase/server'
import { EmployeeClient } from './components/client'

export default async function EmployeesPage() {
  const supabase = await createClient()

  const today = new Date()
  const in30days = new Date(today)
  in30days.setDate(today.getDate() + 30)
  const todayStr    = today.toISOString().slice(0, 10)
  const in30daysStr = in30days.toISOString().slice(0, 10)
  const currentMonth = today.getMonth() + 1  // 1-based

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

  const all = employees ?? []

  // Ending contracts: contract_end_date is between today and today+30
  const endingContracts = all.filter(e =>
    e.contract_end_date && e.contract_end_date >= todayStr && e.contract_end_date <= in30daysStr
  )

  // Birthdays this month: extract month from birth_day string "YYYY-MM-DD"
  const birthdaysThisMonth = all.filter(e => {
    if (!e.birth_day) return false
    const month = parseInt(e.birth_day.slice(5, 7), 10)
    return month === currentMonth
  })

  // New hires this month: date_hired within current month/year
  const currentYear  = today.getFullYear()
  const newHiresThisMonth = all.filter(e => {
    if (!e.date_hired) return false
    const [y, m] = e.date_hired.split('-').map(Number)
    return y === currentYear && m === currentMonth
  })

  // Compute next employee ID server-side
  const maxNum = all.reduce((max, e) => {
    const match = e.employee_id?.match(/^EMP-(\d+)$/)
    if (match) return Math.max(max, parseInt(match[1], 10))
    return max
  }, 0)
  const nextEmployeeId = `EMP-${String(maxNum + 1).padStart(6, '0')}`

  return (
    <div>
      <EmployeeClient
        employees={all}
        departments={departments ?? []}
        nextEmployeeId={nextEmployeeId}
        endingContracts={endingContracts}
        birthdaysThisMonth={birthdaysThisMonth}
        newHiresThisMonth={newHiresThisMonth}
      />
    </div>
  )
}
