// lib/rbac/permissions.ts
import { AppRole, Resource, Action, Permission } from '@/types'

// Define permissions for each role
const ROLE_PERMISSIONS: Record<AppRole, Permission[]> = {
  Admin: [
    // Full access to everything
    { resource: 'employees', action: 'create' },
    { resource: 'employees', action: 'read' },
    { resource: 'employees', action: 'update' },
    { resource: 'employees', action: 'delete'},
    { resource: 'payrolls', action: 'create' },
    { resource: 'payrolls', action: 'read' },
    { resource: 'payrolls', action: 'update' },
    { resource: 'payrolls', action: 'delete' },
    { resource: 'attendance', action: 'read' },
    { resource: 'attendance', action: 'update' },
    { resource: 'attendance', action: 'delete' },
  ],
    User: [
    // Full access to everything, can not remove users
    { resource: 'employees', action: 'create' },
    { resource: 'employees', action: 'read' },
    { resource: 'employees', action: 'update',  },
    { resource: 'employees', action: 'delete',  },
    { resource: 'attendance', action: 'read' },
    { resource: 'attendance', action: 'update',  },
    { resource: 'attendance', action: 'delete', },
    { resource: 'payrolls', action: 'update' },
  ],
  Moderator: [
    // Full access to employees, approval for payroll 
    { resource: 'employees', action: 'create' },
    { resource: 'employees', action: 'read' },
    { resource: 'employees', action: 'update' },
    { resource: 'employees', action: 'delete' },
    { resource: 'attendance', action: 'read' },
    { resource: 'attendance', action: 'update'},
    { resource: 'attendance', action: 'delete' },
    { resource: 'payrolls', action: 'update' },
  ],
  Viewer: [
    // Limited access
    { resource: 'employees', action: 'read' },
    { resource: 'attendance', action: 'read' },
    { resource: 'payrolls', action: 'read' },
  ],
}

/**
 * Check if a role has permission to perform an action on a resource
 */
export function hasPermission(
  role: AppRole,
  resource: Resource,
  action: Action,
  condition?: 'own' | 'any'
): boolean {
  const permissions = ROLE_PERMISSIONS[role]
  
  return permissions.some(permission => {
    const resourceMatch = permission.resource === resource
    const actionMatch = permission.action === action
    
    // If no condition specified, just check resource and action
    if (!condition) {
      return resourceMatch && actionMatch
    }
    
    // If condition is 'own', permission must be 'own' or 'any'
    if (condition === 'own') {
      return resourceMatch && actionMatch && 
        (permission.condition === 'own' || permission.condition === 'any')
    }
    
    // If condition is 'any', permission must be 'any'
    if (condition === 'any') {
      return resourceMatch && actionMatch && permission.condition === 'any'
    }
    
    return false
  })
}

/**
 * Check if user can perform action on a specific resource instance
 */
export function canPerformAction(
  role: AppRole,
  resource: Resource,
  action: Action,
  userId: string,
  resourceOwnerId?: string
): boolean {
  // Check if user has 'any' permission (Admins and Moderators for most resources)
  if (hasPermission(role, resource, action, 'any')) {
    return true
  }
  
  // Check if user has 'own' permission and owns the resource
  if (resourceOwnerId && userId === resourceOwnerId) {
    return hasPermission(role, resource, action, 'own')
  }
  
  // For actions without ownership context (like create, read all)
  return hasPermission(role, resource, action)
}

/**
 * Get all permissions for a role
 */
export function getRolePermissions(role: AppRole): Permission[] {
  return ROLE_PERMISSIONS[role]
}
/**
 * Check if role can manage App Users
 */
export function canManageUsers(role: AppRole): boolean {
  return role === 'Admin'
}

/**
 * Check if role can manage Employees
 */
export function canManageEmployees(role: AppRole): boolean {
  return role === 'Admin'
}

/**
 * Check if role can manage payrolls
 */
export function canManagePayrolls(role: AppRole): boolean {
  return hasPermission(role, 'payrolls', 'create')
}

/**
 * Higher-order function to create permission checker
 */
export function createPermissionChecker(role: AppRole, userId: string) {
  return {
    canCreate: (resource: Resource) => hasPermission(role, resource, 'create'),
    canRead: (resource: Resource) => hasPermission(role, resource, 'read'),
    canUpdate: (resource: Resource, ownerId?: string) => 
      canPerformAction(role, resource, 'update', userId, ownerId),
    canDelete: (resource: Resource, ownerId?: string) => 
      canPerformAction(role, resource, 'delete', userId, ownerId),
    canManageEmployees: () => canManageEmployees(role),
    canManagePayrolls: () => canManagePayrolls(role),
  }
}