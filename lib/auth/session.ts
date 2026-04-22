// lib/auth/session.ts
import { createClient } from '@/lib/supabase/server'
import { cache } from 'react'
import { ProfileRow, AppRole } from '@/types'

export const getCurrentUser = cache(async () => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
})

export const getCurrentProfile = cache(async (): Promise<ProfileRow | null> => {
  const user = await getCurrentUser()
  const supabase = await createClient()
  
  if (!user) return null
  
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()
  
  return profile
})

export const getCurrentUserRole = cache(async (): Promise<AppRole | null> => {
  const profile = await getCurrentProfile()
  return profile?.role ?? null
})

// Require authentication - throws if not authenticated
export async function requireAuth() {
  const user = await getCurrentUser()
  if (!user) {
    throw new Error('Unauthorized')
  }
  return user
}

// Require specific role - throws if not authorized
export async function requireRole(allowedRoles: AppRole[]) {
  const profile = await getCurrentProfile()
  
  if (!profile) {
    throw new Error('Unauthorized')
  }
  
  if (!allowedRoles.includes(profile.role)) {
    throw new Error('Forbidden: Insufficient permissions')
  }
  
  return profile
}