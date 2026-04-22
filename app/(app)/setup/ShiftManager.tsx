'use client'

import { useState } from 'react'
import { Plus, Pencil, Trash2, Moon, Sun, Sunset, Loader2, Check, X } from 'lucide-react'
import { createShift, updateShift, deleteShift } from './actions'
import { ShiftRow } from '@/types'
import { useRouter } from 'next/navigation'

interface Props {
  shifts: ShiftRow[]
}

type EditingState = {
  id: string | null   // null = creating new
  name: string
  start_time: string
  end_time: string
  is_overnight: boolean
}

const BLANK: EditingState = {
  id: null,
  name: '',
  start_time: '',
  end_time: '',
  is_overnight: false,
}

function shiftIcon(name: string) {
  const lower = name.toLowerCase()
  if (lower.includes('night'))     return <Moon className="w-4 h-4 text-indigo-500" />
  if (lower.includes('afternoon') || lower.includes('pm'))
    return <Sunset className="w-4 h-4 text-orange-500" />
  return <Sun className="w-4 h-4 text-yellow-500" />
}

export function ShiftManager({ shifts }: Props) {
  const [editing, setEditing]   = useState<EditingState | null>(null)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const router = useRouter()

  const startCreate = () => setEditing({ ...BLANK })
  const startEdit   = (s: ShiftRow) => setEditing({
    id:           s.id,
    name:         s.name,
    start_time:   s.start_time.slice(0, 5),
    end_time:     s.end_time.slice(0, 5),
    is_overnight: s.is_overnight,
  })
  const cancelEdit  = () => { setEditing(null); setError(null) }

  const handleSave = async () => {
    if (!editing) return
    setLoading(true)
    setError(null)

    const fd = new FormData()
    fd.set('name',         editing.name)
    fd.set('start_time',   editing.start_time)
    fd.set('end_time',     editing.end_time)
    fd.set('is_overnight', String(editing.is_overnight))

    const result = editing.id
      ? await updateShift(editing.id, fd)
      : await createShift(fd)

    setLoading(false)
    if (result.error) {
      setError(result.error)
    } else {
      setEditing(null)
      router.refresh()
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? Attendance records using this shift will lose their shift assignment.`)) return
    setDeleting(id)
    const result = await deleteShift(id)
    setDeleting(null)
    if (result.error) alert(result.error)
    else router.refresh()
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-gray-900">Shift Management</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Shifts are auto-assigned based on employee time-in during CSV upload
          </p>
        </div>
        {!editing && (
          <button
            onClick={startCreate}
            className="flex items-center gap-1.5 bg-blue-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Shift
          </button>
        )}
      </div>

      <div className="p-5 space-y-3">
        {/* Existing shifts */}
        {shifts.map((shift) => {
          const isEditingThis = editing?.id === shift.id

          if (isEditingThis && editing) {
            return (
              <ShiftEditRow
                key={shift.id}
                state={editing}
                onChange={setEditing}
                onSave={handleSave}
                onCancel={cancelEdit}
                loading={loading}
                error={error}
              />
            )
          }

          return (
            <div
              key={shift.id}
              className="flex items-center justify-between py-3 px-4 rounded-lg border border-gray-100 bg-gray-50 hover:bg-gray-100 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-white rounded-lg border border-gray-200 flex items-center justify-center shadow-sm">
                  {shiftIcon(shift.name)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-gray-900 text-sm">{shift.name}</p>
                    {shift.is_overnight && (
                      <span className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded font-medium">
                        Overnight
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5 font-mono">
                    {shift.start_time.slice(0, 5)} → {shift.end_time.slice(0, 5)}
                    {shift.is_overnight && ' (+1 day)'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => startEdit(shift)}
                  className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                  title="Edit shift"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(shift.id, shift.name)}
                  disabled={deleting === shift.id}
                  className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors disabled:opacity-40"
                  title="Delete shift"
                >
                  {deleting === shift.id
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : <Trash2 className="w-3.5 h-3.5" />
                  }
                </button>
              </div>
            </div>
          )
        })}

        {shifts.length === 0 && !editing && (
          <div className="text-center py-8 text-gray-400 text-sm">
            No shifts configured yet. Click "Add Shift" to get started.
          </div>
        )}

        {/* New shift form (editing.id === null) */}
        {editing && editing.id === null && (
          <ShiftEditRow
            state={editing}
            onChange={setEditing}
            onSave={handleSave}
            onCancel={cancelEdit}
            loading={loading}
            error={error}
            isNew
          />
        )}
      </div>

      {/* Overlap hint */}
      {shifts.length > 0 && (
        <div className="px-5 pb-4">
          <p className="text-xs text-gray-400">
            💡 Shifts should not overlap. The system assigns the first matching shift based on time-in.
            Overnight shifts are matched last to avoid boundary conflicts.
          </p>
        </div>
      )}
    </div>
  )
}

// ─── Inline edit row ─────────────────────────────────────────
function ShiftEditRow({
  state,
  onChange,
  onSave,
  onCancel,
  loading,
  error,
  isNew = false,
}: {
  state: EditingState
  onChange: (s: EditingState) => void
  onSave: () => void
  onCancel: () => void
  loading: boolean
  error: string | null
  isNew?: boolean
}) {
  const field = (key: keyof EditingState, value: string | boolean) =>
    onChange({ ...state, [key]: value })

  // Auto-detect overnight when end_time < start_time
  const handleEndTimeChange = (val: string) => {
    field('end_time', val)
    if (state.start_time && val) {
      const [sh, sm] = state.start_time.split(':').map(Number)
      const [eh, em] = val.split(':').map(Number)
      if (!isNaN(sh) && !isNaN(eh)) {
        const isOvernight = (eh * 60 + em) < (sh * 60 + sm)
        onChange({ ...state, end_time: val, is_overnight: isOvernight })
      }
    }
  }

  return (
    <div className={`rounded-lg border p-4 space-y-3 ${isNew ? 'border-blue-200 bg-blue-50/30' : 'border-gray-200 bg-white'}`}>
      {isNew && (
        <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">New Shift</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Shift Name</label>
          <input
            type="text"
            value={state.name}
            onChange={(e) => field('name', e.target.value)}
            placeholder="e.g. Morning Shift"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus={isNew}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Start Time</label>
          <input
            type="time"
            value={state.start_time}
            onChange={(e) => field('start_time', e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">End Time</label>
          <input
            type="time"
            value={state.end_time}
            onChange={(e) => handleEndTimeChange(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Overnight toggle */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => field('is_overnight', !state.is_overnight)}
            className={`relative inline-flex h-5 w-9 flex-shrink-0 rounded-full border-2 border-transparent transition-colors ${
              state.is_overnight ? 'bg-indigo-600' : 'bg-gray-200'
            }`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
              state.is_overnight ? 'translate-x-4' : 'translate-x-0'
            }`} />
          </button>
          <span className="text-sm text-gray-700">Overnight shift (crosses midnight)</span>
          {state.is_overnight && (
            <span className="text-xs text-indigo-600 font-medium">Auto-detected</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onCancel}
            className="flex items-center gap-1 px-3 py-1.5 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={loading || !state.name || !state.start_time || !state.end_time}
            className="flex items-center gap-1 px-3 py-1.5 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            {loading ? 'Saving...' : isNew ? 'Create Shift' : 'Save'}
          </button>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded px-3 py-2">{error}</p>
      )}
    </div>
  )
}
