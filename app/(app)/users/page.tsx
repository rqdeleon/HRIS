// app/admin/users/page.tsx
import { getUsers } from './users'
import { RequireRole } from '@/components/auth/require-role'
import { UsersClient } from './users-client'

export default async function AdminUsersPage() {
  return (
    <RequireRole allowedRoles={['Admin']}>
      <AdminUsersContent />
    </RequireRole>
  )
}

async function AdminUsersContent() {
  const result = await getUsers()
  const users = result.success ? result.data : []

  return (
    <div className="container mx-auto py-8 px-4">
      <UsersClient initialUsers={users} />
    </div>
  )
}