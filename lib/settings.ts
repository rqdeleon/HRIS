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
  // Work differentials
  enable_sunday_differential: false,
  sunday_differential_rate: 1.30,
  enable_holiday_differential: false,
  holiday_differential_rate: 2.00,
  holidays: [],
  // Statutory deductions (PH defaults)
  philhealth_employee_rate: 0.02,
  sss_brackets: [],
  pagibig_employee_rate: 0.02,
  pagibig_max_monthly: 100,
  tax_brackets: [],
  deduction_period_divisor: 2,
  // Company info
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
