import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Mail, Briefcase, DollarSign, Building2, CreditCard, Calendar, IdCard, Phone, Clock, AlertTriangle } from 'lucide-react'

import { createClient } from '@/lib/supabase/server'
import { PageHeader, SectionCard } from '@/components/ui/shared'
import { formatCurrency } from '@/lib/payroll'
import { ProfileTabs } from './ProfileTabs'

const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  regular:        'Regular',
  probationary:   'Probationary',
  contractual:    'Contractual',
  'project-based':'Project-based',
}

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

  const [
    { data: attendance },
    { data: payrollItems },
    { data: trainings },
    { data: warnings },
    { data: notes },
    { data: contacts },
  ] = await Promise.all([
    supabase.from('attendance').select('*').eq('employee_id', id).order('date', { ascending: false }).limit(10),
    supabase.from('payroll_summary').select('*').eq('employee_uuid', id).order('start_date', { ascending: false }).limit(5),
    supabase.from('employee_trainings').select('*').eq('employee_id', id).order('created_at', { ascending: false }),
    supabase.from('employee_warnings').select('*').eq('employee_id', id).order('issued_date', { ascending: false }),
    supabase.from('employee_notes').select('*').eq('employee_id', id).order('created_at', { ascending: false }),
    supabase.from('employee_contacts').select('*').eq('employee_id', id).order('is_primary', { ascending: false }),
  ])

  const totalEarnings = payrollItems?.reduce((sum, i) => sum + i.net_pay, 0) ?? 0
  const deptName = (employee as typeof employee & { departments?: { name: string } | null }).departments?.name ?? employee.department ?? null

  // Contract expiry warning
  const today = new Date()
  const contractEnd = employee.contract_end_date ? new Date(employee.contract_end_date) : null
  const daysToExpiry = contractEnd ? Math.ceil((contractEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)) : null
  const isExpiringSoon = daysToExpiry !== null && daysToExpiry >= 0 && daysToExpiry <= 30
  const isExpired = daysToExpiry !== null && daysToExpiry < 0

  return (
    <div>
      <div className="mb-6">
        <Link href="/employees" className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ArrowLeft className="w-4 h-4" /> Back to Employees
        </Link>
        <PageHeader title={employee.name} description={`${employee.employee_id} · Employee Profile`} />
      </div>

      {/* Contract expiry banner */}
      {(isExpiringSoon || isExpired) && (
        <div className={`mb-5 flex items-center gap-3 rounded-xl px-4 py-3 border text-sm font-medium ${isExpired ? 'bg-red-50 border-red-200 text-red-700' : 'bg-amber-50 border-amber-200 text-amber-700'}`}>
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {isExpired
            ? `Contract expired ${Math.abs(daysToExpiry!)} day${Math.abs(daysToExpiry!) !== 1 ? 's' : ''} ago (${employee.contract_end_date})`
            : `Contract ending in ${daysToExpiry} day${daysToExpiry !== 1 ? 's' : ''} — ${employee.contract_end_date}`}
        </div>
      )}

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
              <div className="flex flex-wrap gap-1.5 justify-center mt-2">
                {deptName && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                    {deptName}
                  </span>
                )}
                {employee.employment_type && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-50 text-gray-600 border border-gray-200">
                    {EMPLOYMENT_TYPE_LABELS[employee.employment_type] ?? employee.employment_type}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-3 text-sm">
              {employee.email && (
                <div className="flex items-center gap-2.5 text-gray-600">
                  <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                  <span className="truncate">{employee.email}</span>
                </div>
              )}
              {employee.phone_number && (
                <div className="flex items-center gap-2.5 text-gray-600">
                  <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>{employee.phone_number}</span>
                </div>
              )}
              {deptName && (
                <div className="flex items-center gap-2.5 text-gray-600">
                  <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>{deptName}</span>
                </div>
              )}
              {employee.position && (
                <div className="flex items-center gap-2.5 text-gray-600">
                  <Briefcase className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>{employee.position}</span>
                </div>
              )}
              <div className="flex items-center gap-2.5 text-gray-600">
                <DollarSign className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="font-medium">{formatCurrency(employee.hourly_rate)}/hr</span>
              </div>
              {employee.birth_day && (
                <div className="flex items-center gap-2.5 text-gray-600">
                  <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>{new Date(employee.birth_day).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                </div>
              )}
            </div>

            {/* Employment dates */}
            {(employee.date_hired || employee.contract_end_date) && (
              <div className="mt-4 pt-4 border-t border-gray-100 space-y-2">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Employment Dates</p>
                {employee.date_hired && (
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-gray-400">Hired:</span>
                    <span>{new Date(employee.date_hired).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                  </div>
                )}
                {employee.contract_end_date && (
                  <div className={`flex items-center gap-2 text-xs ${isExpired ? 'text-red-600' : isExpiringSoon ? 'text-amber-600' : 'text-gray-600'}`}>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-gray-400">Contract end:</span>
                    <span className="font-medium">{new Date(employee.contract_end_date).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                  </div>
                )}
              </div>
            )}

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
              Record created {new Date(employee.created_at).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          </SectionCard>

          {/* Quick stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-xl font-bold text-gray-900">{attendance?.length ?? 0}</p>
              <p className="text-xs text-gray-500 mt-0.5">Days Logged</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-base font-bold text-emerald-600">{formatCurrency(totalEarnings)}</p>
              <p className="text-xs text-gray-500 mt-0.5">Net Earned</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-xl font-bold text-amber-600">{warnings?.length ?? 0}</p>
              <p className="text-xs text-gray-500 mt-0.5">Warnings</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-xl font-bold text-blue-600">{trainings?.filter(t => t.status === 'completed').length ?? 0}</p>
              <p className="text-xs text-gray-500 mt-0.5">Trainings Done</p>
            </div>
          </div>
        </div>

        {/* ── Right: Tabbed content ── */}
        <div className="lg:col-span-2">
          <ProfileTabs
            employee={employee}
            departments={departments ?? []}
            trainings={trainings ?? []}
            warnings={warnings ?? []}
            notes={notes ?? []}
            contacts={contacts ?? []}
            attendance={attendance ?? []}
            payrollItems={payrollItems ?? []}
          />
        </div>
      </div>
    </div>
  )
}
