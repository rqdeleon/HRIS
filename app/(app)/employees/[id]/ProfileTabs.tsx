'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { EmployeeRow, DepartmentRow, EmployeeTraining, EmployeeWarning, EmployeeNote, EmployeeContact, AttendanceRow, PayrollSummaryRow } from '@/types'
import { EditEmployeeForm } from '../EditEmployeeForm'
import { TrainingsPanel } from './TrainingsPanel'
import { WarningsPanel } from './WarningsPanel'
import { NotesPanel } from './NotesPanel'
import { ContactsPanel } from './ContactsPanel'
import { SectionCard, StatusBadge } from '@/components/ui/shared'
import { formatCurrency, formatHours } from '@/lib/payroll'

type Tab = 'edit' | 'movement' | 'contacts' | 'history'

interface Props {
  employee: EmployeeRow
  departments: DepartmentRow[]
  trainings: EmployeeTraining[]
  warnings: EmployeeWarning[]
  notes: EmployeeNote[]
  contacts: EmployeeContact[]
  attendance: AttendanceRow[]
  payrollItems: PayrollSummaryRow[]
}

export function ProfileTabs({ employee, departments, trainings, warnings, notes, contacts, attendance, payrollItems }: Props) {
  const [tab, setTab] = useState<Tab>('edit')

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: 'edit',     label: 'Details' },
    { id: 'movement', label: 'Movement', badge: trainings.length + warnings.length + notes.length || undefined },
    { id: 'contacts', label: 'Contacts',  badge: contacts.length || undefined },
    { id: 'history',  label: 'History' },
  ]

  return (
    <div>
      {/* Tab bar */}
      <div className="flex border-b border-gray-200 mb-5">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'relative px-4 py-2.5 text-sm font-medium transition-colors flex items-center gap-1.5',
              tab === t.id
                ? 'text-blue-600 border-b-2 border-blue-600 -mb-px'
                : 'text-gray-500 hover:text-gray-700'
            )}
          >
            {t.label}
            {t.badge != null && (
              <span className="bg-gray-100 text-gray-600 text-xs px-1.5 py-0.5 rounded-full font-medium">{t.badge}</span>
            )}
          </button>
        ))}
      </div>

      {/* Panels */}
      {tab === 'edit' && (
        <EditEmployeeForm employee={employee} departments={departments} />
      )}

      {tab === 'movement' && (
        <div className="space-y-5">
          <SectionCard title="Trainings">
            <TrainingsPanel employeeId={employee.id} trainings={trainings} />
          </SectionCard>
          <SectionCard title="Warning Reports">
            <WarningsPanel employeeId={employee.id} warnings={warnings} />
          </SectionCard>
          <SectionCard title="HR Notes">
            <NotesPanel employeeId={employee.id} notes={notes} />
          </SectionCard>
        </div>
      )}

      {tab === 'contacts' && (
        <SectionCard title="Emergency / Contact Persons">
          <ContactsPanel employeeId={employee.id} contacts={contacts} />
        </SectionCard>
      )}

      {tab === 'history' && (
        <div className="space-y-5">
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
                    <th className="text-right pb-2 text-xs font-medium text-gray-500">Gross</th>
                    <th className="text-right pb-2 text-xs font-medium text-gray-500">Deductions</th>
                    <th className="text-right pb-2 text-xs font-medium text-gray-500">Net Pay</th>
                    <th className="text-right pb-2 text-xs font-medium text-gray-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {payrollItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 text-gray-700 text-xs tabular-nums">{item.start_date} – {item.end_date}</td>
                      <td className="py-2 text-right text-gray-500 tabular-nums">{formatCurrency(item.gross_pay)}</td>
                      <td className="py-2 text-right text-red-500 tabular-nums">−{formatCurrency(item.total_deductions)}</td>
                      <td className="py-2 text-right font-semibold text-gray-900 tabular-nums">{formatCurrency(item.net_pay)}</td>
                      <td className="py-2 text-right"><StatusBadge status={item.payroll_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  )
}
