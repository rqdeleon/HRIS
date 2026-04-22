'use client'

import { useState } from 'react'
import { Plus, Pencil, Trash2, Loader2, Check, X, Building2 } from 'lucide-react'
import { createDepartment, updateDepartment, deleteDepartment } from './actions'
import { DepartmentRow } from '@/types'
import { useRouter } from 'next/navigation'

export function DepartmentManager({ departments }: { departments: DepartmentRow[] }) {
  const [editingId, setEditingId]     = useState<string | null>(null)
  const [editName,  setEditName]      = useState('')
  const [newName,   setNewName]       = useState('')
  const [showNew,   setShowNew]       = useState(false)
  const [loading,   setLoading]       = useState<string | null>(null)
  const [error,     setError]         = useState<string | null>(null)
  const router = useRouter()

  const startEdit = (d: DepartmentRow) => {
    setEditingId(d.id)
    setEditName(d.name)
    setError(null)
  }
  const cancelEdit = () => { setEditingId(null); setError(null) }

  const handleCreate = async () => {
    if (!newName.trim()) return
    setLoading('new')
    setError(null)
    const fd = new FormData()
    fd.set('name', newName.trim())
    const res = await createDepartment(fd)
    setLoading(null)
    if (res.error) { setError(res.error); return }
    setNewName('')
    setShowNew(false)
    router.refresh()
  }

  const handleUpdate = async (id: string) => {
    if (!editName.trim()) return
    setLoading(id)
    setError(null)
    const fd = new FormData()
    fd.set('name', editName.trim())
    const res = await updateDepartment(id, fd)
    setLoading(null)
    if (res.error) { setError(res.error); return }
    setEditingId(null)
    router.refresh()
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete department "${name}"? Employees assigned here will become unassigned.`)) return
    setLoading(id)
    const res = await deleteDepartment(id)
    setLoading(null)
    if (res.error) { alert(res.error); return }
    router.refresh()
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-gray-900">Department Management</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {departments.length} department{departments.length !== 1 ? 's' : ''} · Employees are assigned via their profile
          </p>
        </div>
        {!showNew && (
          <button
            onClick={() => { setShowNew(true); setError(null) }}
            className="flex items-center gap-1.5 bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        )}
      </div>

      <div className="p-5 space-y-2">
        {/* New department inline form */}
        {showNew && (
          <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
            <Building2 className="w-4 h-4 text-blue-500 flex-shrink-0" />
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); if (e.key === 'Escape') { setShowNew(false); setNewName('') } }}
              placeholder="Department name…"
              className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-blue-400"
            />
            <button
              onClick={handleCreate}
              disabled={loading === 'new' || !newName.trim()}
              className="text-blue-600 hover:text-blue-800 disabled:opacity-40"
            >
              {loading === 'new' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            </button>
            <button onClick={() => { setShowNew(false); setNewName(''); setError(null) }} className="text-gray-400 hover:text-gray-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {departments.length === 0 && !showNew && (
          <p className="text-sm text-gray-400 text-center py-6">No departments yet. Click "Add" to create one.</p>
        )}

        {departments.map((dept) => (
          <div
            key={dept.id}
            className="flex items-center gap-3 py-2.5 px-3 rounded-lg hover:bg-gray-50 group transition-colors"
          >
            <div className="w-7 h-7 rounded-md bg-blue-50 border border-blue-100 flex items-center justify-center flex-shrink-0">
              <Building2 className="w-3.5 h-3.5 text-blue-600" />
            </div>

            {editingId === dept.id ? (
              <>
                <input
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleUpdate(dept.id); if (e.key === 'Escape') cancelEdit() }}
                  className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  onClick={() => handleUpdate(dept.id)}
                  disabled={loading === dept.id}
                  className="text-emerald-600 hover:text-emerald-800 disabled:opacity-40"
                >
                  {loading === dept.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                </button>
                <button onClick={cancelEdit} className="text-gray-400 hover:text-gray-600">
                  <X className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 text-sm font-medium text-gray-900">{dept.name}</span>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => startEdit(dept)}
                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(dept.id, dept.name)}
                    disabled={loading === dept.id}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors disabled:opacity-40"
                  >
                    {loading === dept.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </>
            )}
          </div>
        ))}

        {error && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded px-3 py-2 mt-2">{error}</p>
        )}
      </div>
    </div>
  )
}
