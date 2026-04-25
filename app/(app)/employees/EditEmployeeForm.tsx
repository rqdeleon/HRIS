'use client'

import { useState } from 'react'
import { Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { updateEmployee } from './actions'
import { EmployeeRow, DepartmentRow } from '@/types'
import { useRouter } from 'next/navigation'

interface Props {
  employee: EmployeeRow
  departments: DepartmentRow[]
}

export function EditEmployeeForm({ employee, departments }: Props) {
  const [loading, setLoading]   = useState(false)
  const [error,   setError]     = useState<string | null>(null)
  const [success, setSuccess]   = useState(false)
  const [showGovIds, setShowGovIds] = useState(
    !!(employee.sss_number || employee.philhealth_number || employee.pagibig_number || employee.tin_id)
  )
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)
    const result = await updateEmployee(employee.id, new FormData(e.currentTarget))
    setLoading(false)
    if (result.error) { setError(result.error); return }
    setSuccess(true)
    router.refresh()
    setTimeout(() => setSuccess(false), 3000)
  }

  const inp = "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"

  return (
    <div className="bg-white rounded-xl border border-gray-200">
      <div className="px-5 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-900">Edit Details</h2>
      </div>
      <form onSubmit={handleSubmit} className="p-5 space-y-5">

        {/* ── Basic Info ── */}
        <section>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Basic Information</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Employee ID *</label>
              <input name="employee_id" type="text" required defaultValue={employee.employee_id} className={inp} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
              <input name="name" type="text" required defaultValue={employee.name} className={inp} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input name="email" type="email" defaultValue={employee.email ?? ''} placeholder="Optional" className={inp} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
              <input name="phone_number" type="tel" defaultValue={employee.phone_number ?? ''} placeholder="09171234567" className={inp} />
            </div>
          </div>
          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">Birthday</label>
            <input name="birth_day" type="date" defaultValue={employee.birth_day ?? ''} className="w-48 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white" />
          </div>
        </section>

        {/* ── Employment ── */}
        <section>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Employment</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
              <select name="department_id" defaultValue={employee.department_id ?? ''} className={inp}>
                <option value="">— No department —</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Position / Job Title</label>
              <input name="position" type="text" defaultValue={employee.position ?? ''} placeholder="e.g. Engineer" className={inp} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Employment Type</label>
              <select name="employment_type" defaultValue={employee.employment_type ?? 'regular'} className={inp}>
                <option value="regular">Regular</option>
                <option value="probationary">Probationary</option>
                <option value="contractual">Contractual</option>
                <option value="project-based">Project-based</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hourly Rate (PHP) *</label>
              <input name="hourly_rate" type="number" required min="0" step="0.01" defaultValue={employee.hourly_rate} className={inp} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date Hired / Onboarding</label>
              <input name="date_hired" type="date" defaultValue={employee.date_hired ?? ''} className={inp} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contract End Date</label>
              <input name="contract_end_date" type="date" defaultValue={employee.contract_end_date ?? ''} className={inp} />
            </div>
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
            Government IDs
          </button>

          {showGovIds && (
            <div className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">SSS Number</label>
                <input name="sss_number" type="text" defaultValue={employee.sss_number ?? ''} placeholder="01-2345678-9" className={inp} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">PhilHealth Number</label>
                <input name="philhealth_number" type="text" defaultValue={employee.philhealth_number ?? ''} placeholder="1234-5678-9012" className={inp} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Pag-IBIG Number</label>
                <input name="pagibig_number" type="text" defaultValue={employee.pagibig_number ?? ''} placeholder="1234-5678-9012" className={inp} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">TIN ID</label>
                <input name="tin_id" type="text" defaultValue={employee.tin_id ?? ''} placeholder="123-456-789-000" className={inp} />
              </div>
            </div>
          )}
        </section>

        {error && <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-700">{error}</div>}
        {success && <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-sm text-green-700">✓ Employee updated successfully</div>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  )
}
