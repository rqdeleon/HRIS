// components/auth/require-role.tsx (Server Component version)
import { redirect } from 'next/navigation'
import { ReactNode } from 'react'

import { getCurrentProfile } from '@/lib/auth/session'
import { AppRole } from '@/types'

interface RequireRoleProps {
  children: ReactNode
  allowedRoles: AppRole[]
  redirectTo?: string
}

export async function RequireRole({
  children,
  allowedRoles,
  redirectTo = '/dashboard',
}: RequireRoleProps) {
  const profile = await getCurrentProfile()

  if (!profile || !allowedRoles.includes(profile.role)) {
    redirect(redirectTo)
  }

  return <>{children}</>
}