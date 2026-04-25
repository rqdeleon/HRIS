'use client'

import { useState } from 'react'
import { Plus, Pencil, Trash2, Loader2, StickyNote } from 'lucide-react'
import { EmployeeNote, NoteCategory } from '@/types'
import { addNote, updateNote, deleteNote } from '../actions'

const CATEGORY_LABELS: Record<NoteCategory, string> = {
  general:             'General',
  previous_company:    'Previous Company',
  previous_department: 'Previous Department',
  other:               'Other',
}

const EMPTY = { content: '', category: 'general' as NoteCategory }

interface Props {
  employeeId: string
  notes: EmployeeNote[]
}

export function NotesPanel({ employeeId, notes }: Props) {
  const [form, setForm] = useState<typeof EMPTY | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const inp = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white'

  function openAdd() { setForm({ ...EMPTY }); setEditId(null); setError(null) }
  function openEdit(n: EmployeeNote) { setForm({ content: n.content, category: n.category }); setEditId(n.id); setError(null) }
  function cancel() { setForm(null); setEditId(null) }

  async function handleSave() {
    if (!form?.content?.trim()) { setError('Note content is required'); return }
    setLoading(true); setError(null)
    const result = editId
      ? await updateNote(editId, employeeId, { content: form.content, category: form.category })
      : await addNote(employeeId, { content: form.content, category: form.category })
    setLoading(false)
    if (result.error) { setError(result.error); return }
    cancel()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this note?')) return
    await deleteNote(id, employeeId)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{notes.length} note{notes.length !== 1 ? 's' : ''}</p>
        <button onClick={openAdd} className="flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700">
          <Plus className="w-4 h-4" /> Add Note
        </button>
      </div>

      {/* Form */}
      {form && (
        <div className="border border-purple-200 rounded-xl p-4 bg-purple-50/40 space-y-3">
          <h4 className="text-sm font-semibold text-gray-800">{editId ? 'Edit Note' : 'New Note'}</h4>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
              <select className={inp} value={form.category} onChange={e => setForm(f => f && ({ ...f, category: e.target.value as NoteCategory }))}>
                {(Object.keys(CATEGORY_LABELS) as NoteCategory[]).map(k => (
                  <option key={k} value={k}>{CATEGORY_LABELS[k]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Note *</label>
              <textarea className={inp} rows={4} value={form.content} onChange={e => setForm(f => f && ({ ...f, content: e.target.value }))} placeholder="Enter note..." />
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
      {notes.length === 0 && !form ? (
        <div className="text-center py-8 text-gray-400">
          <StickyNote className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No notes yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notes.map(n => (
            <div key={n.id} className="flex items-start gap-3 bg-white border border-gray-200 rounded-lg px-4 py-3">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-purple-600 mb-1">{CATEGORY_LABELS[n.category]}</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{n.content}</p>
                <p className="text-xs text-gray-400 mt-1.5">
                  {new Date(n.created_at).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}
                  {n.updated_at !== n.created_at && ' · edited'}
                </p>
              </div>
              <div className="shrink-0 flex gap-1">
                <button onClick={() => openEdit(n)} className="p-1 text-gray-400 hover:text-blue-600"><Pencil className="w-3.5 h-3.5" /></button>
                <button onClick={() => handleDelete(n.id)} className="p-1 text-gray-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
