'use client'

import { useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { updateDeductionSettings } from './actions'
import { SettingsRow } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useRouter } from 'next/navigation'

interface Props {
  settings: Omit<SettingsRow, 'updated_at'> & { updated_at?: string }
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

export function DeductionsSettingsForm({ settings }: Props) {
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)

    const result = await updateDeductionSettings(new FormData(e.currentTarget))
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

      <SectionCard
        title="Statutory Deductions"
        description="Philippine mandatory deductions computed per payroll period"
      >
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="philhealth_employee_rate">PhilHealth Employee Rate</Label>
            <Input
              id="philhealth_employee_rate"
              name="philhealth_employee_rate"
              type="number"
              step="0.0001"
              min="0"
              max="1"
              defaultValue={settings.philhealth_employee_rate ?? 0.02}
            />
            <p className="text-xs text-gray-400">Employee share only — e.g. 0.02 = 2% of monthly salary</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pagibig_employee_rate">Pag-IBIG Employee Rate</Label>
            <Input
              id="pagibig_employee_rate"
              name="pagibig_employee_rate"
              type="number"
              step="0.0001"
              min="0"
              max="1"
              defaultValue={settings.pagibig_employee_rate ?? 0.02}
            />
            <p className="text-xs text-gray-400">Employee share only — e.g. 0.02 = 2%</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="pagibig_max_monthly">Pag-IBIG Monthly Cap (PHP)</Label>
            <Input
              id="pagibig_max_monthly"
              name="pagibig_max_monthly"
              type="number"
              step="0.01"
              min="0"
              defaultValue={settings.pagibig_max_monthly ?? 100}
            />
            <p className="text-xs text-gray-400">Maximum monthly Pag-IBIG contribution (PHP 100 standard)</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deduction_period_divisor">Periods per Month</Label>
            <Input
              id="deduction_period_divisor"
              name="deduction_period_divisor"
              type="number"
              min="1"
              max="12"
              defaultValue={settings.deduction_period_divisor ?? 2}
            />
            <p className="text-xs text-gray-400">2 = semi-monthly, 1 = monthly — splits monthly deductions per period</p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="SSS Contribution Brackets"
        description="Array of { min, max, ee_contribution } objects. max: null for the top bracket."
      >
        <textarea
          name="sss_brackets"
          rows={8}
          defaultValue={JSON.stringify(settings.sss_brackets ?? [], null, 2)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
          spellCheck={false}
        />
        <p className="text-xs text-gray-400">Values are monthly employee contributions in PHP.</p>
      </SectionCard>

      <SectionCard
        title="BIR Withholding Tax Brackets"
        description="Array of { min, max, base_tax, rate } objects using monthly taxable income (TRAIN Law 2024). max: null for top bracket."
      >
        <textarea
          name="tax_brackets"
          rows={8}
          defaultValue={JSON.stringify(settings.tax_brackets ?? [], null, 2)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
          spellCheck={false}
        />
      </SectionCard>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {success && (
        <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
          ✓ Deduction settings saved
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {loading ? 'Saving…' : 'Save Deduction Settings'}
        </Button>
      </div>
    </form>
  )
}
