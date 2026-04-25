'use client'

import { useRouter, usePathname, useSearchParams } from 'next/navigation'

interface Dept { id: string; name: string }

interface Props {
  departments: Dept[]
  selectedDept?: string
}

export function PayrollListDeptFilter({ departments, selectedDept }: Props) {
  const router       = useRouter()
  const pathname     = usePathname()
  const searchParams = useSearchParams()

  if (departments.length === 0) return null

  const handleChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value) {
      params.set('dept', value)
    } else {
      params.delete('dept')
    }
    router.push(`${pathname}?${params.toString()}`)
  }

  return (
    <div className="flex items-center gap-2">
      <label className="text-sm text-gray-500 font-medium">Department:</label>
      <select
        value={selectedDept ?? ''}
        onChange={(e) => handleChange(e.target.value)}
        className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
      >
        <option value="">All departments</option>
        {departments.map((d) => (
          <option key={d.id} value={d.id}>{d.name}</option>
        ))}
      </select>
    </div>
  )
}
