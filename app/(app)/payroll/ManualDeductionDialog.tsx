'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Loader2, Save } from 'lucide-react'
import { RecurringDeduction } from '@/types'
import { addManualDeduction, saveRecurringDeduction } from './actions'
import { formatCurrency } from '@/lib/payroll'

interface Props {
  payrollRunId: string
  employeeId: string
  employeeName: string
  recurringDeductions: RecurringDeduction[]
}

export function ManualDeductionDialog({ payrollRunId, employeeId, employeeName, recurringDeductions }: Props) {
  const router = useRouter()
  const [open, setOpen]           = useState(false)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState<string | null>(null)
  const [success, setSuccess]     = useState<string | null>(null)
  const [checked, setChecked]     = useState<Record<string, boolean>>({})
  const [label, setLabel]         = useState('')
  const [amount, setAmount]       = useState('')
  const [saveRecurring, setSaveRecurring] = useState(false)

  const handleApplyRecurring = async () => {
    const selected = recurringDeductions.filter((d) => checked[d.id])
    if (selected.length === 0) { setError('Select at least one recurring deduction.'); return }
    setLoading(true); setError(null); setSuccess(null)
    for (const d of selected) {
      const result = await addManualDeduction(payrollRunId, employeeId, { label: d.label, amount: d.amount })
      if (result.error) { setError(result.error); setLoading(false); return }
    }
    setLoading(false)
    setSuccess(`Applied ${selected.length} recurring deduction(s).`)
    setChecked({})
    router.refresh()
  }

  const handleOneTime = async () => {
    const amt = parseFloat(amount)
    if (!label.trim() || isNaN(amt) || amt <= 0) { setError('Enter a valid label and amount.'); return }
    setLoading(true); setError(null); setSuccess(null)

    const result = await addManualDeduction(payrollRunId, employeeId, { label: label.trim(), amount: amt })
    if (result.error) { setError(result.error); setLoading(false); return }

    if (saveRecurring) {
      await saveRecurringDeduction(employeeId, { label: label.trim(), amount: amt })
    }

    setLoading(false)
    setSuccess(`Deduction added${saveRecurring ? ' and saved as recurring' : ''}.`)
    setLabel('')
    setAmount('')
    setSaveRecurring(false)
    router.refresh()
  }

  if (!open) {
    return (
      <button
        onClick={() => { setOpen(true); setError(null); setSuccess(null) }}
        className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-2 py-1 rounded transition-colors"
        title={`Add deduction for ${employeeName}`}
      >
        <Plus className="w-3.5 h-3.5" /> Add
      </button>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setOpen(false)}>
      <div
        className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-md mx-4 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-semibold text-gray-900 mb-1">Add Deduction</h3>
        <p className="text-xs text-gray-500 mb-5">{employeeName}</p>

        {error   && <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded px-3 py-2 mb-4">{error}</p>}
        {success && <p className="text-sm text-green-700 bg-green-50 border border-green-100 rounded px-3 py-2 mb-4">{success}</p>}

        {/* Recurring section */}
        {recurringDeductions.length > 0 && (
          <div className="mb-5">
            <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-2">Saved Recurring Deductions</p>
            <div className="space-y-1.5 mb-3">
              {recurringDeductions.map((d) => (
                <label key={d.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!checked[d.id]}
                    onChange={(e) => setChecked((prev) => ({ ...prev, [d.id]: e.target.checked }))}
                    className="rounded border-gray-300 text-blue-600"
                  />
                  <span className="flex-1 text-gray-700">{d.label}</span>
                  <span className="text-gray-500 tabular-nums">{formatCurrency(d.amount)}</span>
                </label>
              ))}
            </div>
            <button
              onClick={handleApplyRecurring}
              disabled={loading || Object.values(checked).every((v) => !v)}
              className="flex items-center gap-1.5 text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Apply Selected
            </button>
          </div>
        )}

        <div className={recurringDeductions.length > 0 ? 'border-t border-gray-100 pt-5' : ''}>
          <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">One-time Deduction</p>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Label</label>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Cash Advance, Loan"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Amount (PHP)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={saveRecurring}
                onChange={(e) => setSaveRecurring(e.target.checked)}
                className="rounded border-gray-300 text-blue-600"
              />
              <span className="text-gray-600">Save as recurring deduction for this employee</span>
              <Save className="w-3.5 h-3.5 text-gray-400" />
            </label>
          </div>

          <div className="flex gap-2 mt-4">
            <button
              onClick={handleOneTime}
              disabled={loading || !label.trim() || !amount}
              className="flex items-center gap-1.5 text-sm bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Add Deduction
            </button>
            <button
              onClick={() => setOpen(false)}
              className="text-sm text-gray-600 px-4 py-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
