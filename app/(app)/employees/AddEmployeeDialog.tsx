'use client'

import { useState, useRef } from 'react'
import { Plus, Loader2, ChevronUp, ChevronDown } from 'lucide-react'
import { createEmployee } from './actions'
import { useRouter } from 'next/navigation'
import { DepartmentRow } from '@/types'
import { Button } from '@/components/ui/button'

interface Props {
  departments: DepartmentRow[]
  nextEmployeeId: string
}

export function AddEmployeeDialog({ departments, nextEmployeeId }: Props) {
  const [open, setOpen]        = useState(false)
  const [loading, setLoading]  = useState(false)
  const [error, setError]      = useState<string | null>(null)
  const [showGovIds, setShowGovIds] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const router  = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const result = await createEmployee(new FormData(e.currentTarget))

    setLoading(false)
    if (result.error) { setError(result.error); return }

    setOpen(false)
    formRef.current?.reset()
    setShowGovIds(false)
    router.refresh()
  }

  const inp = "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
      >
        <Plus className="w-4 h-4" />
        Add Employee
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => { setOpen(false); setError(null) }} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="px-6 py-5 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">Add Employee</h2>
              <p className="text-sm text-gray-500 mt-0.5">Fill in the employee details below.</p>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto flex-1 px-6 py-5">
              <form ref={formRef} id="add-emp-form" onSubmit={handleSubmit} className="space-y-5">

                {/* ── Basic Info ── */}
                <section>
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Basic Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Employee ID *</label>
                      <input name="employee_id" type="text" required defaultValue={nextEmployeeId} placeholder="EMP-000001" className={inp} />
                      <p className="text-xs text-gray-400 mt-0.5">Must be unique</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                      <input name="name" type="text" required placeholder="Juan Dela Cruz" className={inp} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                      <input name="email" type="email" placeholder="juan@company.com" className={inp} />
                      <p className="text-xs text-gray-400 mt-0.5">Optional</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                      <input name="phone_number" type="tel" placeholder="09171234567" className={inp} />
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Birthday</label>
                    <input name="birth_day" type="date" className="w-48 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white" />
                  </div>
                </section>
                
                {/* ── Employment ── */}
                <section>
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Employment</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                      <select name="department_id" className={inp}>
                        <option value="">— No department —</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Position / Job Title</label>
                      <input name="position" type="text" placeholder="e.g. Software Engineer" className={inp} />
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Hourly Rate (PHP) *</label>
                    <input name="hourly_rate" type="number" required min="0" step="0.01" placeholder="50.00" className="w-48 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white" />
                  </div>
                </section>

                {/* ── Government IDs (collapsible) ── */}
                <section>
                  <button
                    type="button"
                    onClick={() => setShowGovIds((v) => !v)}
                    className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase tracking-wide hover:text-gray-700 transition-colors"
                  >
                    {showGovIds ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    Government IDs (optional)
                  </button>

                  {showGovIds && (
                    <div className="mt-3 grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">SSS Number</label>
                        <input name="sss_number" type="text" placeholder="01-2345678-9" className={inp} />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">PhilHealth Number</label>
                        <input name="philhealth_number" type="text" placeholder="1234-5678-9012" className={inp} />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Pag-IBIG Number</label>
                        <input name="pagibig_number" type="text" placeholder="1234-5678-9012" className={inp} />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">TIN ID</label>
                        <input name="tin_id" type="text" placeholder="123-456-789-000" className={inp} />
                      </div>
                    </div>
                  )}
                </section>

                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-700">{error}</div>
                )}
              </form>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-100 flex gap-3">
              <button
                type="button"
                onClick={() => { setOpen(false); setError(null) }}
                className="flex-1 border border-gray-300 text-gray-700 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="add-emp-form"
                disabled={loading}
                className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? 'Saving…' : 'Add Employee'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
