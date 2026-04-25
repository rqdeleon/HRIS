'use client'

import { useEffect, useState } from 'react'

export function NavbarClock() {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  if (!now) return null

  const time = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const date = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  return (
    <div className="hidden sm:flex flex-col items-end text-xs leading-tight select-none">
      <span className="font-mono font-semibold text-foreground tabular-nums">{time}</span>
      <span className="text-muted-foreground">{date}</span>
    </div>
  )
}
