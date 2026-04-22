import { SettingsRow } from '@/types'

export const DEFAULT_SETTINGS: Omit<SettingsRow, 'updated_at'> = {
  id: 1,
  default_hourly_rate: 50.00,
  overtime_multiplier: 1.25,
  enable_overtime: true,
  regular_hours_per_day: 8.0,
  minimum_hours_per_day: 4.0,
  payroll_frequency: 'semi-monthly',
  payroll_period_days: 15,
  company_name: 'My Company',
  company_email: '',
  company_address: '',
}

export const PAYROLL_FREQUENCY_LABELS: Record<string, string> = {
  'weekly': 'Weekly',
  'bi-weekly': 'Bi-Weekly',
  'semi-monthly': 'Semi-Monthly (1st & 15th)',
  'monthly': 'Monthly',
}
