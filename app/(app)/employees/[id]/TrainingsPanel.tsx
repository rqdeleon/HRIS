'use client'

import { useState } from 'react'
import { Plus, Pencil, Trash2, Loader2, GraduationCap } from 'lucide-react'
import { EmployeeTraining, TrainingStatus } from '@/types'
import { addTraining, updateTraining, deleteTraining } from '../actions'

const STATUS_LABELS: Record<TrainingStatus, { label: string; className: string }> = {
  scheduled: { label: 'Scheduled',  className: 'bg-blue-50 text-blue-700 border-blue-200' },
  ongoing:   { label: 'Ongoing',    className: 'bg-amber-50 text-amber-700 border-amber-200' },
  completed: { label: 'Completed',  className: 'bg-green-50 text-green-700 border-green-200' },
}

const EMPTY: Partial<EmployeeTraining> = { title: '', provider: '', status: 'scheduled', start_date: '', end_date: '', notes: '' }

interface Props {
  employeeId: string
  trainings: EmployeeTraining[]
}

export function TrainingsPanel({ employeeId, trainings }: Props) {
  const [form, setForm] = useState<Partial<EmployeeTraining> | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const inp = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white'

  function openAdd() { setForm({ ...EMPTY }); setEditId(null); setError(null) }
  function openEdit(t: EmployeeTraining) { setForm({ ...t }); setEditId(t.id); setError(null) }
  function cancel() { setForm(null); setEditId(null) }

  async function handleSave() {
    if (!form?.title?.trim()) { setError('Title is required'); return }
    setLoading(true); setError(null)
    const data = {
      title:      form.title!,
      provider:   form.provider  || undefined,
      status:     form.status    || 'scheduled',
      start_date: form.start_date || undefined,
      end_date:   form.end_date   || undefined,
      notes:      form.notes      || undefined,
    }
    const result = editId
      ? await updateTraining(editId, employeeId, data)
      : await addTraining(employeeId, data)
    setLoading(false)
    if (result.error) { setError(result.error); return }
    cancel()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this training record?')) return
    await deleteTraining(id, employeeId)
  }

  const grouped: Record<TrainingStatus, EmployeeTraining[]> = { scheduled: [], ongoing: [], completed: [] }
  for (const t of trainings) grouped[t.status].push(t)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{trainings.length} record{trainings.length !== 1 ? 's' : ''}</p>
        <button onClick={openAdd} className="flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700">
          <Plus className="w-4 h-4" /> Add Training
        </button>
      </div>

      {/* Form */}
      {form && (
        <div className="border border-blue-200 rounded-xl p-4 bg-blue-50/40 space-y-3">
          <h4 className="text-sm font-semibold text-gray-800">{editId ? 'Edit Training' : 'New Training'}</h4>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Title *</label>
              <input className={inp} value={form.title ?? ''} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Safety Orientation" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Provider / Trainer</label>
              <input className={inp} value={form.provider ?? ''} onChange={e => setForm(f => ({ ...f, provider: e.target.value }))} placeholder="Optional" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
              <select className={inp} value={form.status ?? 'scheduled'} onChange={e => setForm(f => ({ ...f, status: e.target.value as TrainingStatus }))}>
                <option value="scheduled">Scheduled</option>
                <option value="ongoing">Ongoing</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Start Date</label>
              <input type="date" className={inp} value={form.start_date ?? ''} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">End Date</label>
              <input type="date" className={inp} value={form.end_date ?? ''} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
              <textarea className={inp} rows={2} value={form.notes ?? ''} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional notes" />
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
      {trainings.length === 0 && !form ? (
        <div className="text-center py-8 text-gray-400">
          <GraduationCap className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No training records yet</p>
        </div>
      ) : (
        (['ongoing', 'scheduled', 'completed'] as TrainingStatus[]).map(status =>
          grouped[status].length > 0 && (
            <div key={status}>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{STATUS_LABELS[status].label}</p>
              <div className="space-y-2">
                {grouped[status].map(t => (
                  <div key={t.id} className="flex items-start gap-3 bg-white border border-gray-200 rounded-lg px-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900">{t.title}</p>
                      {t.provider && <p className="text-xs text-gray-500">{t.provider}</p>}
                      {(t.start_date || t.end_date) && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          {t.start_date ?? '?'} → {t.end_date ?? 'ongoing'}
                        </p>
                      )}
                      {t.notes && <p className="text-xs text-gray-500 mt-1 italic">{t.notes}</p>}
                    </div>
                    <span className={`shrink-0 text-xs px-2 py-0.5 rounded border font-medium ${STATUS_LABELS[t.status].className}`}>
                      {STATUS_LABELS[t.status].label}
                    </span>
                    <div className="shrink-0 flex gap-1">
                      <button onClick={() => openEdit(t)} className="p-1 text-gray-400 hover:text-blue-600"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(t.id)} className="p-1 text-gray-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        )
      )}
    </div>
  )
}
