import { createClient } from '@/lib/supabase/server'
import { BulkUploadClient } from './BulkUploadClient'

export default async function BulkUploadPage() {
  const supabase = await createClient()

  const [
    { data: employees },
    { data: departments },
  ] = await Promise.all([
    supabase
      .from('employees')
      .select('*, departments(id, name)')
      .order('name'),
    supabase
      .from('departments')
      .select('*')
      .order('name'),
  ])

  return (
    <BulkUploadClient
      dbEmployees={employees ?? []}
      departments={departments ?? []}
    />
  )
}
