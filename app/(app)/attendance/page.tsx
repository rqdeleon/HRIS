import { createClient } from '@/lib/supabase/server'
import { AttendanceClient } from './components/client'

export default async function AttendancePage() {
  const supabase = await createClient()

  const [
    { data: shifts },
    { data: attendance }
  ] = await Promise.all([
    supabase.from('shifts').select('*').order('start_time'),
    supabase
      .from('attendance_detail')
      .select('*')
      .order('date', { ascending: false })
      .limit(200),
  ])

  return (
    <main>
      <AttendanceClient attendance={attendance ?? []} shifts={shifts ?? []} />
    </main>
  )
}
