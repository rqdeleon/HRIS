'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw, Loader2 } from 'lucide-react'
import { applyRecurringDeductionsToRun } from './actions'

interface Props { payrollRunId: string }

export function ApplyRecurringButton({ payrollRunId }: Props) {
  const router          = useRouter()
  const [loading, setLoading] = useState(false)
  const [result,  setResult]  = useState<string | null>(null)

  const handleClick = async () => {
    setLoading(true); setResult(null)
    const res = await applyRecurringDeductionsToRun(payrollRunId)
    setLoading(false)
    if (res.error) {
      setResult(`Error: ${res.error}`)
    } else {
      setResult(`Applied to ${res.applied ?? 0} employee(s).`)
      router.refresh()
      setTimeout(() => setResult(null), 4000)
    }
  }

  return (
    <div className="flex items-center gap-2">
      {result && <span className="text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-1 rounded">{result}</span>}
      <button
        onClick={handleClick}
        disabled={loading}
        className="flex items-center gap-1.5 border border-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
        title="Apply all active recurring deductions to this payroll run"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
        Apply Recurring
      </button>
    </div>
  )
}
