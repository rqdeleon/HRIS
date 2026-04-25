'use client'

import { useState } from 'react'
import { Loader2, Save, Plus, X, CalendarDays, Sun, Star } from 'lucide-react'
import { updatePayrollSettings } from './actions'
import { SettingsRow } from '@/types'
import { PAYROLL_FREQUENCY_LABELS } from '@/lib/settings'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useRouter } from 'next/navigation'

interface Props {
  settings: Omit<SettingsRow, 'updated_at'> & { updated_at?: string }
}

function Toggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
        enabled ? 'bg-blue-600' : 'bg-gray-200'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
          enabled ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

function SectionCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white">
      <div className="px-5 py-4 border-b border-gray-100">
        <h3 className="font-semibold text-gray-900 text-sm">{title}</h3>
        {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
      </div>
      <div className="p-5 space-y-4">{children}</div>
    </div>
  )
}

export function PayrollSettingsForm({ settings }: Props) {
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [success, setSuccess]   = useState(false)
  const router = useRouter()

  const [enableOvertime,    setEnableOvertime]    = useState(settings.enable_overtime)
  const [enableSunday,      setEnableSunday]      = useState(settings.enable_sunday_differential ?? false)
  const [enableHoliday,     setEnableHoliday]     = useState(settings.enable_holiday_differential ?? false)
  const [holidays,          setHolidays]          = useState<string[]>(settings.holidays ?? [])
  const [holidayInput,      setHolidayInput]      = useState('')
  const [payrollFrequency,  setPayrollFrequency]  = useState(settings.payroll_frequency)

  function addHoliday() {
    const val = holidayInput.trim()
    if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return
    if (holidays.includes(val)) return
    setHolidays((prev) => [...prev].concat(val).sort())
    setHolidayInput('')
  }

  function removeHoliday(date: string) {
    setHolidays((prev) => prev.filter((d) => d !== date))
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)

    const formData = new FormData(e.currentTarget)
    formData.set('enable_overtime',             String(enableOvertime))
    formData.set('enable_sunday_differential',  String(enableSunday))
    formData.set('enable_holiday_differential', String(enableHoliday))
    formData.set('holidays',                    JSON.stringify(holidays))
    formData.set('payroll_frequency',           payrollFrequency)

    const result = await updatePayrollSettings(formData)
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
    <form onSubmit={handleSubmit} className="space-y-4">

      {/* Payroll Defaults */}
      <SectionCard title="Payroll Defaults" description="Default values used during payroll computation">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="default_hourly_rate">Default Hourly Rate (PHP)</Label>
            <Input
              id="default_hourly_rate"
              name="default_hourly_rate"
              type="number"
              step="0.01"
              min="0"
              defaultValue={settings.default_hourly_rate}
            />
            <p className="text-xs text-gray-400">Used as default for new employees</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="regular_hours_per_day">Regular Hours Per Day</Label>
            <Input
              id="regular_hours_per_day"
              name="regular_hours_per_day"
              type="number"
              step="0.5"
              min="1"
              max="24"
              defaultValue={settings.regular_hours_per_day}
            />
            <p className="text-xs text-gray-400">Hours before overtime kicks in</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="minimum_hours_per_day">Minimum Hours Per Day</Label>
            <Input
              id="minimum_hours_per_day"
              name="minimum_hours_per_day"
              type="number"
              step="0.5"
              min="0"
              max="24"
              defaultValue={settings.minimum_hours_per_day}
            />
            <p className="text-xs text-gray-400">For validation reference</p>
          </div>
        </div>
      </SectionCard>

      {/* Payroll Schedule */}
      <SectionCard title="Payroll Schedule">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Payroll Frequency</Label>
            <Select value={payrollFrequency} onValueChange={(v) => setPayrollFrequency(v as typeof payrollFrequency)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PAYROLL_FREQUENCY_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="payroll_period_days">Payroll Period (days)</Label>
            <Input
              id="payroll_period_days"
              name="payroll_period_days"
              type="number"
              min="1"
              max="31"
              defaultValue={settings.payroll_period_days}
            />
          </div>
        </div>
      </SectionCard>

      {/* Overtime Rules */}
      <SectionCard title="Overtime Rules">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-900">Enable Overtime Computation</p>
            <p className="text-xs text-gray-500">When disabled, all hours are treated as regular</p>
          </div>
          <Toggle enabled={enableOvertime} onToggle={() => setEnableOvertime((v) => !v)} />
        </div>

        {enableOvertime && (
          <div className="space-y-1.5">
            <Label htmlFor="overtime_multiplier">Overtime Multiplier</Label>
            <div className="flex items-center gap-2">
              <Input
                id="overtime_multiplier"
                name="overtime_multiplier"
                type="number"
                step="0.05"
                min="1"
                defaultValue={settings.overtime_multiplier}
                className="w-36"
              />
              <span className="text-sm text-gray-500">× hourly rate (e.g., 1.25 = 125%)</span>
            </div>
          </div>
        )}
        {!enableOvertime && (
          <input type="hidden" name="overtime_multiplier" value={settings.overtime_multiplier} />
        )}
      </SectionCard>

      {/* Work Differentials */}
      <SectionCard
        title="Work Differentials"
        description="Additional pay multipliers for Sunday and holiday work"
      >
        {/* Sunday Differential */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-amber-50 flex items-center justify-center">
                <Sun className="w-4 h-4 text-amber-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">Sunday Work Differential</p>
                <p className="text-xs text-gray-500">Apply a premium rate for work done on Sundays</p>
              </div>
            </div>
            <Toggle enabled={enableSunday} onToggle={() => setEnableSunday((v) => !v)} />
          </div>

          {enableSunday && (
            <div className="ml-9 space-y-1.5">
              <Label htmlFor="sunday_differential_rate">Sunday Rate Multiplier</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="sunday_differential_rate"
                  name="sunday_differential_rate"
                  type="number"
                  step="0.05"
                  min="1"
                  defaultValue={settings.sunday_differential_rate ?? 1.30}
                  className="w-36"
                />
                <span className="text-sm text-gray-500">× hourly rate (e.g., 1.30 = 130%)</span>
              </div>
            </div>
          )}
          {!enableSunday && (
            <input type="hidden" name="sunday_differential_rate" value={settings.sunday_differential_rate ?? 1.30} />
          )}
        </div>

        <div className="border-t border-gray-100" />

        {/* Holiday Differential */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center">
                <Star className="w-4 h-4 text-red-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">Holiday Work Differential</p>
                <p className="text-xs text-gray-500">Apply a premium rate for work done on declared holidays</p>
              </div>
            </div>
            <Toggle enabled={enableHoliday} onToggle={() => setEnableHoliday((v) => !v)} />
          </div>

          {enableHoliday && (
            <div className="ml-9 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="holiday_differential_rate">Holiday Rate Multiplier</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="holiday_differential_rate"
                    name="holiday_differential_rate"
                    type="number"
                    step="0.05"
                    min="1"
                    defaultValue={settings.holiday_differential_rate ?? 2.00}
                    className="w-36"
                  />
                  <span className="text-sm text-gray-500">× hourly rate (e.g., 2.00 = 200%)</span>
                </div>
              </div>

              {/* Holiday Dates */}
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-gray-400" />
                  Declared Holiday Dates
                </Label>
                <div className="flex gap-2">
                  <Input
                    type="date"
                    value={holidayInput}
                    onChange={(e) => setHolidayInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addHoliday() }}}
                    className="flex-1"
                    placeholder="YYYY-MM-DD"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={addHoliday}>
                    <Plus className="w-4 h-4" />
                    Add
                  </Button>
                </div>

                {holidays.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {holidays.map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1 bg-red-50 text-red-700 border border-red-200 rounded-md px-2 py-0.5 text-xs font-medium"
                      >
                        {d}
                        <button
                          type="button"
                          onClick={() => removeHoliday(d)}
                          className="hover:text-red-900 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic">No holidays added yet</p>
                )}
              </div>
            </div>
          )}
          {!enableHoliday && (
            <input type="hidden" name="holiday_differential_rate" value={settings.holiday_differential_rate ?? 2.00} />
          )}
        </div>
      </SectionCard>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {success && (
        <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
          ✓ Payroll settings saved
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {loading ? 'Saving…' : 'Save Payroll Settings'}
        </Button>
      </div>
    </form>
  )
}
