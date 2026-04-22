'use client'

import { useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { updateSettings } from './actions'
import { SettingsRow } from '@/types'
import { PAYROLL_FREQUENCY_LABELS } from '@/lib/settings'
import { useRouter } from 'next/navigation'

interface Props {
  settings: Omit<SettingsRow, 'updated_at'> & { updated_at?: string }
}

export function SettingsForm({ settings }: Props) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [enableOvertime, setEnableOvertime] = useState(settings.enable_overtime)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)

    const formData = new FormData(e.currentTarget)
    formData.set('enable_overtime', String(enableOvertime))

    const result = await updateSettings(formData)
    setLoading(false)

    if (result.error) {
      setError(result.error)
    } else {
      setSuccess(true)
      router.refresh()
      setTimeout(() => setSuccess(false), 3000)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-2xl">
      {/* Payroll Defaults */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Payroll Defaults</h2>
          <p className="text-xs text-gray-500 mt-0.5">Default values used during payroll computation</p>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Default Hourly Rate (PHP)
              </label>
              <input
                name="default_hourly_rate"
                type="number"
                step="0.01"
                min="0"
                defaultValue={settings.default_hourly_rate}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-400 mt-1">Used as default when adding new employees</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Regular Hours Per Day
              </label>
              <input
                name="regular_hours_per_day"
                type="number"
                step="0.5"
                min="1"
                max="24"
                defaultValue={settings.regular_hours_per_day}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-400 mt-1">Hours before overtime kicks in</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Minimum Hours Per Day
              </label>
              <input
                name="minimum_hours_per_day"
                type="number"
                step="0.5"
                min="0"
                max="24"
                defaultValue={settings.minimum_hours_per_day}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-400 mt-1">For validation reference</p>
            </div>
          </div>
        </div>
      </div>

      {/* Overtime Settings */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Overtime Rules</h2>
        </div>
        <div className="p-5 space-y-4">
          {/* Enable Overtime Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">Enable Overtime Computation</p>
              <p className="text-xs text-gray-500">When disabled, all hours are treated as regular</p>
            </div>
            <button
              type="button"
              onClick={() => setEnableOvertime(!enableOvertime)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                enableOvertime ? 'bg-blue-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  enableOvertime ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {enableOvertime && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Overtime Multiplier
              </label>
              <div className="flex items-center gap-2">
                <input
                  name="overtime_multiplier"
                  type="number"
                  step="0.05"
                  min="1"
                  defaultValue={settings.overtime_multiplier}
                  className="w-36 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-500">× hourly rate (e.g., 1.25 = 125%)</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Payroll Schedule */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Payroll Schedule</h2>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Payroll Frequency
              </label>
              <select
                name="payroll_frequency"
                defaultValue={settings.payroll_frequency}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {Object.entries(PAYROLL_FREQUENCY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Payroll Period (days)
              </label>
              <input
                name="payroll_period_days"
                type="number"
                min="1"
                max="31"
                defaultValue={settings.payroll_period_days}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 text-sm text-green-700">
          ✓ Settings saved successfully
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading}
          className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {loading ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  )
}
