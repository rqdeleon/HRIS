'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { requireRole, getCurrentProfile } from '@/lib/auth/session'
import { AppRole } from '@/types'
import { canManageUsers } from '@/lib/rbac/permissions'

export async function getUsers() {
  const profile = await getCurrentProfile()
  
  if (!profile) {
    return { success: false, error: 'Unauthorized' }
  }

  const supabase = await createClient()
  
  const { data: users, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, data: users }
}

export async function updateUserRole(userId: string, newRole: AppRole) {
  // Only admins can update user roles
  const profile = await requireRole(['Admin'])
  
  if (!canManageUsers(profile.role)) {
    return { success: false, error: 'Insufficient permissions' }
  }

  // Prevent admins from changing their own role
  if (profile.id === userId) {
    return { success: false, error: 'Cannot change your own role' }
  }

  const supabase = await createClient()
  
  const { data: user, error } = await supabase
    .from('profiles')
    .update({ role: newRole })
    .eq('id', userId)
    .select()
    .single()

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/users')
  
  return { success: true, data: user }
}

export async function deleteUser(userId: string) {
  // Only admins can delete users
  const profile = await requireRole(['Admin'])
  
  if (!canManageUsers(profile.role)) {
    return { success: false, error: 'Insufficient permissions' }
  }

  // Prevent admins from deleting themselves
  if (profile.id === userId) {
    return { success: false, error: 'Cannot delete your own account' }
  }

  const supabase = await createClient()
  
  // Deleting profile will cascade to notes due to foreign key
  const { error } = await supabase
    .from('profiles')
    .delete()
    .eq('id', userId)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/users')
  
  return { success: true }
}