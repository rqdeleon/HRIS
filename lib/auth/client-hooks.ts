// lib/auth/client-hooks.ts
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { User } from '@supabase/supabase-js'
import { AppRole } from '@/types'
import { createPermissionChecker } from '@/lib/rbac/permissions'
import { useProfileContext } from './profile-context'

export function useUser() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const supabase = createClient()

    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null)
        setLoading(false)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  return { user, loading }
}

// Reads from the ProfileProvider — no subscription created here
export function useProfile() {
  return useProfileContext()
}

export function usePermissions() {
  const { profile } = useProfile()

  if (!profile) return null

  return createPermissionChecker(profile.role, profile.id)
}