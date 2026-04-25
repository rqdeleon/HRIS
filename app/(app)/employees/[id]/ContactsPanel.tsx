'use client'

import { useState } from 'react'
import { Plus, Pencil, Trash2, Loader2, PhoneCall, Star } from 'lucide-react'
import { EmployeeContact } from '@/types'
import { addContact, updateContact, deleteContact } from '../actions'

const EMPTY = { name: '', relationship: '', phone: '', email: '', address: '', is_primary: false }

interface Props {
  employeeId: string
  contacts: EmployeeContact[]
}

export function ContactsPanel({ employeeId, contacts }: Props) {
  const [form, setForm] = useState<typeof EMPTY | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const inp = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white'

  function openAdd() { setForm({ ...EMPTY }); setEditId(null); setError(null) }
  function openEdit(c: EmployeeContact) {
    setForm({ name: c.name, relationship: c.relationship, phone: c.phone ?? '', email: c.email ?? '', address: c.address ?? '', is_primary: c.is_primary })
    setEditId(c.id); setError(null)
  }
  function cancel() { setForm(null); setEditId(null) }

  async function handleSave() {
    if (!form?.name?.trim()) { setError('Name is required'); return }
    if (!form?.relationship?.trim()) { setError('Relationship is required'); return }
    setLoading(true); setError(null)
    const data = {
      name:         form.name,
      relationship: form.relationship,
      phone:        form.phone    || undefined,
      email:        form.email    || undefined,
      address:      form.address  || undefined,
      is_primary:   form.is_primary,
    }
    const result = editId
      ? await updateContact(editId, employeeId, data)
      : await addContact(employeeId, data)
    setLoading(false)
    if (result.error) { setError(result.error); return }
    cancel()
  }

  async function handleDelete(id: string) {
    if (!confirm('Remove this contact?')) return
    await deleteContact(id, employeeId)
  }

  const sorted = [...contacts].sort((a, b) => Number(b.is_primary) - Number(a.is_primary))

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{contacts.length} contact{contacts.length !== 1 ? 's' : ''}</p>
        <button onClick={openAdd} className="flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700">
          <Plus className="w-4 h-4" /> Add Contact
        </button>
      </div>

      {/* Form */}
      {form && (
        <div className="border border-green-200 rounded-xl p-4 bg-green-50/40 space-y-3">
          <h4 className="text-sm font-semibold text-gray-800">{editId ? 'Edit Contact' : 'New Emergency Contact'}</h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Full Name *</label>
              <input className={inp} value={form.name} onChange={e => setForm(f => f && ({ ...f, name: e.target.value }))} placeholder="Contact name" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Relationship *</label>
              <input className={inp} value={form.relationship} onChange={e => setForm(f => f && ({ ...f, relationship: e.target.value }))} placeholder="e.g. Spouse, Parent" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Phone</label>
              <input type="tel" className={inp} value={form.phone} onChange={e => setForm(f => f && ({ ...f, phone: e.target.value }))} placeholder="09171234567" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Email</label>
              <input type="email" className={inp} value={form.email} onChange={e => setForm(f => f && ({ ...f, email: e.target.value }))} placeholder="Optional" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Address</label>
              <input className={inp} value={form.address} onChange={e => setForm(f => f && ({ ...f, address: e.target.value }))} placeholder="Optional" />
            </div>
            <div className="col-span-2 flex items-center gap-2">
              <input type="checkbox" id="is_primary" checked={form.is_primary} onChange={e => setForm(f => f && ({ ...f, is_primary: e.target.checked }))} className="rounded" />
              <label htmlFor="is_primary" className="text-sm text-gray-700">Primary / emergency contact</label>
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
      {contacts.length === 0 && !form ? (
        <div className="text-center py-8 text-gray-400">
          <PhoneCall className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No emergency contacts yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map(c => (
            <div key={c.id} className="flex items-start gap-3 bg-white border border-gray-200 rounded-lg px-4 py-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-medium text-gray-900">{c.name}</p>
                  {c.is_primary && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
                </div>
                <p className="text-xs text-gray-500">{c.relationship}</p>
                {c.phone   && <p className="text-xs text-gray-600 mt-0.5">📞 {c.phone}</p>}
                {c.email   && <p className="text-xs text-gray-600">✉ {c.email}</p>}
                {c.address && <p className="text-xs text-gray-500 mt-0.5">{c.address}</p>}
              </div>
              <div className="shrink-0 flex gap-1">
                <button onClick={() => openEdit(c)} className="p-1 text-gray-400 hover:text-blue-600"><Pencil className="w-3.5 h-3.5" /></button>
                <button onClick={() => handleDelete(c.id)} className="p-1 text-gray-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
