// components/auth/permission-guard.tsx
'use client'

import { usePermissions } from '@/lib/auth/client-hooks'
import { Resource, Action } from '@/types'
import { ReactNode } from 'react'

interface PermissionGuardProps {
  children: ReactNode
  resource: Resource
  action: Action
  ownerId?: string
  fallback?: ReactNode
}

export function PermissionGuard({
  children,
  resource,
  action,
  ownerId,
  fallback = null,
}: PermissionGuardProps) {
  const permissions = usePermissions()

  if (!permissions) {
    return <>{fallback}</>
  }

  let hasPermission = false

  switch (action) {
    case 'create':
      hasPermission = permissions.canCreate(resource)
      break
    case 'read':
      hasPermission = permissions.canRead(resource)
      break
    case 'update':
      hasPermission = permissions.canUpdate(resource, ownerId)
      break
    case 'delete':
      hasPermission = permissions.canDelete(resource, ownerId)
      break
  }

  if (!hasPermission) {
    return <>{fallback}</>
  }

  return <>{children}</>
}

