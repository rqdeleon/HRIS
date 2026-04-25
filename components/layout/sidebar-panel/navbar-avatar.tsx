'use client'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useProfile } from '@/lib/auth/client-hooks'
import { AppRole } from '@/types'

const ROLE_ABBR: Record<AppRole, string> = {
  User: 'HR',
  Moderator: 'mgr',
  Admin: 'adm',
  Viewer: 'vw',
}

const ROLE_LABEL: Record<AppRole, string> = {
  User: 'HR User',
  Moderator: 'Manager',
  Admin: 'Administrator',
  Viewer: 'Viewer',
}

const ROLE_COLORS: Record<AppRole, string> = {
  User: 'bg-blue-500 text-white',
  Moderator: 'bg-amber-500 text-white',
  Admin: 'bg-rose-600 text-white',
  Viewer: 'bg-slate-400 text-white',
}

export function NavbarAvatar() {
  const { profile, loading } = useProfile()

  if (loading) {
    return <div className="h-9 w-9 rounded-full bg-muted animate-pulse" />
  }

  const role = profile?.role ?? 'Viewer'
  const abbr = ROLE_ABBR[role]
  const label = ROLE_LABEL[role]
  const colorClass = ROLE_COLORS[role]
  const displayName = profile?.name || profile?.email || 'User'

  return (
    <TooltipProvider>
      <Tooltip delayDuration={150}>
        <TooltipTrigger asChild>
          <Avatar className="h-9 w-9 cursor-pointer ring-2 ring-border ring-offset-2 ring-offset-background transition-opacity hover:opacity-80">
            <AvatarFallback className={`${colorClass} text-xs font-bold uppercase`}>
              {abbr}
            </AvatarFallback>
          </Avatar>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="flex flex-col gap-0.5 text-left">
          <p className="font-medium">{displayName}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
          {profile?.email && profile.name && (
            <p className="text-xs text-muted-foreground">{profile.email}</p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
