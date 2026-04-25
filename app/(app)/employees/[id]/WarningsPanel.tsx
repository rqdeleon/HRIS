'use client'

import { useState } from 'react'
import { Plus, Pencil, Trash2, Loader2, AlertTriangle } from 'lucide-react'
import { EmployeeWarning, WarningType } from '@/types'
import { addWarning, updateWarning, deleteWarning } from '../actions'

const TYPE_CONFIG: Record<WarningType, { label: string; className: string }> = {
  verbal:  { label: 'Verbal Warning',  className: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  written: { label: 'Written Warning', className: 'bg-orange-50 text-orange-700 border-orange-200' },
  final:   { label: 'Final Warning',   className: 'bg-red-50 text-red-700 border-red-200' },
}

const today = new Date().toISOString().slice(0, 10)
const EMPTY = { type: 'verbal' as WarningType, subject: '', description: '', issued_date: today }

interface Props {
  employeeId: string
  warnings: EmployeeWarning[]
}

export function WarningsPanel({ employeeId, warnings }: Props) {
  const [form, setForm] = useState<typeof EMPTY | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const inp = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white'

  function openAdd() { setForm({ ...EMPTY }); setEditId(null); setError(null) }
  function openEdit(w: EmployeeWarning) {
    setForm({ type: w.type, subject: w.subject, description: w.description ?? '', issued_date: w.issued_date })
    setEditId(w.id); setError(null)
  }
  function cancel() { setForm(null); setEditId(null) }

  async function handleSave() {
    if (!form?.subject?.trim()) { setError('Subject is required'); return }
    setLoading(true); setError(null)
    const data = { type: form.type, subject: form.subject, description: form.description || undefined, issued_date: form.issued_date }
    const result = editId
      ? await updateWarning(editId, employeeId, data)
      : await addWarning(employeeId, data)
    setLoading(false)
    if (result.error) { setError(result.error); return }
    cancel()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this warning record?')) return
    await deleteWarning(id, employeeId)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{warnings.length} record{warnings.length !== 1 ? 's' : ''}</p>
        <button onClick={openAdd} className="flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700">
          <Plus className="w-4 h-4" /> Add Warning
        </button>
      </div>

      {/* Form */}
      {form && (
        <div className="border border-orange-200 rounded-xl p-4 bg-orange-50/40 space-y-3">
          <h4 className="text-sm font-semibold text-gray-800">{editId ? 'Edit Warning' : 'New Warning'}</h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Type</label>
              <select className={inp} value={form.type} onChange={e => setForm(f => f && ({ ...f, type: e.target.value as WarningType }))}>
                <option value="verbal">Verbal Warning</option>
                <option value="written">Written Warning</option>
                <option value="final">Final Warning</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Date Issued</label>
              <input type="date" className={inp} value={form.issued_date} onChange={e => setForm(f => f && ({ ...f, issued_date: e.target.value }))} />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Subject *</label>
              <input className={inp} value={form.subject} onChange={e => setForm(f => f && ({ ...f, subject: e.target.value }))} placeholder="e.g. Repeated tardiness" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
              <textarea className={inp} rows={3} value={form.description} onChange={e => setForm(f => f && ({ ...f, description: e.target.value }))} placeholder="Details of the incident..." />
            </div>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={cancel} className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-50">Cancel</button>
            <button type="button" onClick={handleSave} disabled={loading} className="text-sm px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5">
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save
            </button>
          </div>
        </div>
      )}

      {/* List */}
      {warnings.length === 0 && !form ? (
        <div className="text-center py-8 text-gray-400">
          <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No warning records</p>
        </div>
      ) : (
        <div className="space-y-2">
          {warnings.map(w => (
            <div key={w.id} className="flex items-start gap-3 bg-white border border-gray-200 rounded-lg px-4 py-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900">{w.subject}</p>
                {w.description && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{w.description}</p>}
                <p className="text-xs text-gray-400 mt-1">Issued: {new Date(w.issued_date).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
              <span className={`shrink-0 text-xs px-2 py-0.5 rounded border font-medium ${TYPE_CONFIG[w.type].className}`}>
                {TYPE_CONFIG[w.type].label}
              </span>
              <div className="shrink-0 flex gap-1">
                <button onClick={() => openEdit(w)} className="p-1 text-gray-400 hover:text-blue-600"><Pencil className="w-3.5 h-3.5" /></button>
                <button onClick={() => handleDelete(w.id)} className="p-1 text-gray-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
