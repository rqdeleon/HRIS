import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/ui/shared'
import { SetupTabs } from './SetupTabs'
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
      <SetupTabs
        settings={s}
        shifts={shifts ?? []}
        departments={departments ?? []}
      />
    </div>
  )
}
