'use client'

import { useProfile } from '@/lib/auth/client-hooks'
import { AppRole } from '@/types'
import { ReactNode } from 'react'
import { Button } from '../ui/button'

interface RoleGuardProps {
  children: ReactNode
  allowedRoles: AppRole[]
  fallback?: ReactNode
  showLoading?: boolean
}

export function FallBackRole(){
  return(
    <>
      <Button aria-disabled='true' variant="outline" className='opacity-40 pointer-events-none'>
         un-able to access
      </Button>
    </>
  )
}

export function RoleGuard({
  children,
  allowedRoles,
  fallback=<FallBackRole />,
  showLoading = false,
}: RoleGuardProps) {
  const { profile, loading } = useProfile()

  if (loading && showLoading) {
    return <div className="flex justify-center p-4">Loading...</div>
  }

  if (!profile || !allowedRoles.includes(profile.role)) {
    return <>{fallback}</>
  }

  return <>{children}</>
}