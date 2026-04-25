'use client'

import { useState } from 'react'
import { Building2, Users, Calculator, Receipt } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CompanyInfoForm }       from './CompanyInfoForm'
import { DepartmentManager }     from './DepartmentManager'
import { ShiftManager }          from './ShiftManager'
import { PayrollSettingsForm }   from './PayrollSettingsForm'
import { DeductionsSettingsForm } from './DeductionsSettingsForm'
import { DepartmentRow, SettingsRow, ShiftRow } from '@/types'

interface Props {
  settings:    Omit<SettingsRow, 'updated_at'> & { updated_at?: string }
  shifts:      ShiftRow[]
  departments: DepartmentRow[]
}

type TabId = 'company' | 'organization' | 'payroll' | 'deductions'

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'company',      label: 'Company',       icon: <Building2  className="w-4 h-4" /> },
  { id: 'organization', label: 'Organization',  icon: <Users      className="w-4 h-4" /> },
  { id: 'payroll',      label: 'Payroll Rules', icon: <Calculator className="w-4 h-4" /> },
  { id: 'deductions',   label: 'Deductions',    icon: <Receipt    className="w-4 h-4" /> },
]

export function SetupTabs({ settings, shifts, departments }: Props) {
  const [activeTab, setActiveTab] = useState<TabId>('company')

  return (
    <div>
      {/* Tab Bar */}
      <div className="flex gap-1 border-b border-gray-200 mb-6">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 transition-colors',
              activeTab === tab.id
                ? 'border-blue-600 text-blue-600 bg-blue-50/50'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      {activeTab === 'company' && (
        <div className="space-y-4 max-w-2xl">
          <CompanyInfoForm settings={settings} />
        </div>
      )}

      {activeTab === 'organization' && (
        <div className="space-y-4 max-w-2xl">
          <DepartmentManager departments={departments} />
          <ShiftManager shifts={shifts} />
        </div>
      )}

      {activeTab === 'payroll' && (
        <div className="max-w-2xl">
          <PayrollSettingsForm settings={settings} />
        </div>
      )}

      {activeTab === 'deductions' && (
        <div className="max-w-2xl">
          <DeductionsSettingsForm settings={settings} />
        </div>
      )}
    </div>
  )
}
