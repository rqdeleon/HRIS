'use client'

import { useState } from 'react'
import { Loader2, Save, Building2 } from 'lucide-react'
import { updateCompanyInfo } from './actions'
import { SettingsRow } from '@/types'
import { useRouter } from 'next/navigation'

interface Props {
  settings: Pick<SettingsRow, 'company_name' | 'company_email' | 'company_address'>
}

export function CompanyInfoForm({ settings }: Props) {
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)

    const result = await updateCompanyInfo(new FormData(e.currentTarget))
    setLoading(false)

    if (result.error) {
      setError(result.error)
    } else {
      setSuccess(true)
      router.refresh()
      setTimeout(() => setSuccess(false), 3000)
    }
  }

  const inputCls = "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"

  return (
    <div className="bg-white rounded-xl border border-gray-200">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
        <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
          <Building2 className="w-4 h-4 text-blue-600" />
        </div>
        <div>
          <h2 className="font-semibold text-gray-900">Company Information</h2>
          <p className="text-xs text-gray-500 mt-0.5">Appears on payslips and exported reports</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Company Name *</label>
          <input
            name="company_name"
            type="text"
            required
            defaultValue={settings.company_name ?? ''}
            placeholder="Acme Corporation"
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Company Email</label>
            <input
              name="company_email"
              type="email"
              defaultValue={settings.company_email ?? ''}
              placeholder="hr@company.com"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Company Address</label>
          <textarea
            name="company_address"
            rows={2}
            defaultValue={settings.company_address ?? ''}
            placeholder="123 Business St., Makati City, Metro Manila"
            className={`${inputCls} resize-none`}
          />
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-700">{error}</div>
        )}
        {success && (
          <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-sm text-green-700">
            ✓ Company information saved
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {loading ? 'Saving…' : 'Save Company Info'}
          </button>
        </div>
      </form>
    </div>
  )
}
