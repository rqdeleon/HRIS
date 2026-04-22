import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/ui/shared'
import { SettingsForm }     from './SettingsForm'
import { ShiftManager }     from './ShiftManager'
import { DepartmentManager } from './DepartmentManager'
import { CompanyInfoForm }  from './CompanyInfoForm'
import { DEFAULT_SETTINGS } from '@/lib/settings'

export default async function SetupPage() {
  const supabase = await createClient()

  const [
    { data: settings },
    { data: shifts },
    { data: departments },
  ] = await Promise.all([
    supabase.from('settings').select('*').single(),
    supabase.from('shifts').select('*').order('start_time'),
    supabase.from('departments').select('*').order('name'),
  ])

  const s = settings ?? DEFAULT_SETTINGS

  return (
    <div>
      <PageHeader
        title="System Setup"
        description="Configure company info, departments, payroll rules, and shifts"
      />
      <div className="space-y-6 max-w-2xl">
        <CompanyInfoForm settings={s} />
        <DepartmentManager departments={departments ?? []} />
        <ShiftManager shifts={shifts ?? []} />
        <SettingsForm settings={s} />
      </div>
    </div>
  )
}
