'use client'

import { useState } from 'react'
import { CheckCircle, Trash2, Loader2 } from 'lucide-react'
import { approvePayrollRun, deletePayrollRun } from './actions'
import { useRouter } from 'next/navigation'

export function PayrollApproveButton({ id }: { id: string }) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleApprove = async () => {
    if (!confirm('Approve and lock this payroll run? This action cannot be undone.')) return
    setLoading(true)
    const result = await approvePayrollRun(id)
    setLoading(false)
    if (result.error) {
      alert(`Error: ${result.error}`)
    } else {
      router.refresh()
    }
  }

  return (
    <button
      onClick={handleApprove}
      disabled={loading}
      className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <CheckCircle className="w-4 h-4" />
      )}
      {loading ? 'Approving...' : 'Approve Payroll'}
    </button>
  )
}

export function PayrollDeleteButton({ id }: { id: string }) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleDelete = async () => {
    if (!confirm('Delete this draft payroll run? All computed data will be lost.')) return
    setLoading(true)
    const result = await deletePayrollRun(id)
    setLoading(false)
    if (result.error) {
      alert(`Error: ${result.error}`)
    } else {
      router.push('/payroll')
    }
  }

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="flex items-center gap-2 border border-red-200 text-red-600 px-3 py-2 rounded-lg text-sm font-medium hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
      Delete
    </button>
  )
}
