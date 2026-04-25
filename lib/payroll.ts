import { AttendanceRow, EmployeeRow, PayrollComputationInput, PayrollComputationResult, SettingsRow, SSSBracket, TaxBracket } from '@/types'
import { effectiveHours } from './shifts'

export function computeHoursWorked(timeIn: string, timeOut: string): number {
  const [inH, inM] = timeIn.split(':').map(Number)
  const [outH, outM] = timeOut.split(':').map(Number)

  let inMinutes  = inH  * 60 + inM
  let outMinutes = outH * 60 + outM

  if (outMinutes <= inMinutes) {
    outMinutes += 1440
  }

  // Always deduct 1 hr (60 min) for meal break
  const diffMinutes = outMinutes - inMinutes - 60
  if (diffMinutes <= 0) return 0

  return Math.round((diffMinutes / 60) * 100) / 100
}

// ─── Statutory deduction helpers ─────────────────────────────

export function computePhilHealth(
  grossMonthly: number,
  employeeRate: number,
  periodDivisor: number
): number {
  const monthly = grossMonthly * employeeRate
  return Math.round((monthly / periodDivisor) * 100) / 100
}

export function computeSSS(
  grossMonthly: number,
  brackets: SSSBracket[],
  periodDivisor: number
): number {
  const bracket = brackets.find(
    (b) => grossMonthly >= b.min && (b.max === null || grossMonthly <= b.max)
  )
  if (!bracket) return 0
  return Math.round((bracket.ee_contribution / periodDivisor) * 100) / 100
}

export function computePagIBIG(
  grossMonthly: number,
  employeeRate: number,
  maxMonthly: number,
  periodDivisor: number
): number {
  const uncapped = grossMonthly * employeeRate
  const monthly = Math.min(uncapped, maxMonthly)
  return Math.round((monthly / periodDivisor) * 100) / 100
}

export function computeWithholdingTax(
  monthlyTaxableIncome: number,
  brackets: TaxBracket[],
  periodDivisor: number
): number {
  if (monthlyTaxableIncome <= 0) return 0
  const bracket = brackets.find(
    (b) => monthlyTaxableIncome >= b.min && (b.max === null || monthlyTaxableIncome < b.max)
  )
  if (!bracket) return 0
  const excess = monthlyTaxableIncome - bracket.min
  const monthly = bracket.base_tax + excess * bracket.rate
  return Math.round((monthly / periodDivisor) * 100) / 100
}

// ─── Core payroll computation ─────────────────────────────────

export function computeEmployeePayroll(
  input: PayrollComputationInput,
  manualDeductionsAmount = 0
): PayrollComputationResult {
  const { employee, attendanceRecords, settings } = input
  const {
    regular_hours_per_day,
    overtime_multiplier,
    enable_overtime,
    enable_sunday_differential  = false,
    sunday_differential_rate    = 1.30,
    enable_holiday_differential = false,
    holiday_differential_rate   = 2.00,
    holidays                    = [],
    philhealth_employee_rate    = 0.02,
    sss_brackets                = [],
    pagibig_employee_rate       = 0.02,
    pagibig_max_monthly         = 100,
    tax_brackets                = [],
    deduction_period_divisor    = 2,
  } = settings

  let totalRegularHours  = 0
  let totalOvertimeHours = 0
  let totalSundayHours   = 0
  let totalSundayPay     = 0
  let totalHolidayHours  = 0
  let totalHolidayPay    = 0

  for (const record of attendanceRecords) {
    if (!record.hours_worked) continue

    const tardinessMinutes = record.tardiness_minutes ?? 0
    const dailyHours = effectiveHours(record.hours_worked, tardinessMinutes)
    if (dailyHours <= 0) continue

    // Use noon to avoid DST boundary issues when parsing YYYY-MM-DD
    const dateObj  = new Date(record.date + 'T12:00:00')
    const isHoliday = enable_holiday_differential && (holidays as string[]).includes(record.date)
    const isSunday  = !isHoliday && enable_sunday_differential && dateObj.getDay() === 0

    const otAllowed = enable_overtime && (record.ot_approved !== false)

    if (isHoliday) {
      const regPortion = Math.min(dailyHours, regular_hours_per_day)
      const otPortion  = otAllowed ? Math.max(0, dailyHours - regular_hours_per_day) : 0
      totalHolidayHours += regPortion + otPortion
      totalHolidayPay   += regPortion * employee.hourly_rate * holiday_differential_rate
      totalHolidayPay   += otPortion  * employee.hourly_rate * holiday_differential_rate * overtime_multiplier
    } else if (isSunday) {
      const regPortion = Math.min(dailyHours, regular_hours_per_day)
      const otPortion  = otAllowed ? Math.max(0, dailyHours - regular_hours_per_day) : 0
      totalSundayHours += regPortion + otPortion
      totalSundayPay   += regPortion * employee.hourly_rate * sunday_differential_rate
      totalSundayPay   += otPortion  * employee.hourly_rate * sunday_differential_rate * overtime_multiplier
    } else {
      if (dailyHours <= regular_hours_per_day) {
        totalRegularHours += dailyHours
      } else {
        totalRegularHours += regular_hours_per_day
        if (otAllowed) {
          totalOvertimeHours += dailyHours - regular_hours_per_day
        } else if (enable_overtime) {
          // OT enabled globally but rejected for this record — excess is unpaid
        } else {
          totalRegularHours += dailyHours - regular_hours_per_day
        }
      }
    }
  }

  totalRegularHours  = Math.round(totalRegularHours  * 100) / 100
  totalOvertimeHours = Math.round(totalOvertimeHours * 100) / 100
  totalSundayHours   = Math.round(totalSundayHours   * 100) / 100
  totalHolidayHours  = Math.round(totalHolidayHours  * 100) / 100

  const regular_pay  = Math.round(totalRegularHours  * employee.hourly_rate * 100) / 100
  const overtime_pay = Math.round(totalOvertimeHours * employee.hourly_rate * overtime_multiplier * 100) / 100
  const sunday_pay   = Math.round(totalSundayPay  * 100) / 100
  const holiday_pay  = Math.round(totalHolidayPay * 100) / 100
  const gross_pay    = Math.round((regular_pay + overtime_pay + sunday_pay + holiday_pay) * 100) / 100

  // Monthly equivalents for statutory computation
  const grossMonthly = gross_pay * deduction_period_divisor

  const philhealth_ee = computePhilHealth(grossMonthly, philhealth_employee_rate, deduction_period_divisor)
  const sss_ee        = computeSSS(grossMonthly, sss_brackets, deduction_period_divisor)
  const pagibig_ee    = computePagIBIG(grossMonthly, pagibig_employee_rate, pagibig_max_monthly, deduction_period_divisor)

  const mandatoryMonthly = (philhealth_ee + sss_ee + pagibig_ee) * deduction_period_divisor
  const monthlyTaxable   = Math.max(0, grossMonthly - mandatoryMonthly)
  const withholding_tax  = computeWithholdingTax(monthlyTaxable, tax_brackets, deduction_period_divisor)

  const total_mandatory_deductions = Math.round((philhealth_ee + sss_ee + pagibig_ee + withholding_tax) * 100) / 100
  const manual_deductions          = Math.round(manualDeductionsAmount * 100) / 100
  const total_deductions           = Math.round((total_mandatory_deductions + manual_deductions) * 100) / 100
  const net_pay                    = Math.round(Math.max(0, gross_pay - total_deductions) * 100) / 100

  return {
    employee_id: employee.id,
    regular_hours:  totalRegularHours,
    overtime_hours: totalOvertimeHours,
    sunday_hours:   totalSundayHours,
    sunday_pay,
    holiday_hours:  totalHolidayHours,
    holiday_pay,
    regular_pay,
    overtime_pay,
    gross_pay,
    philhealth_ee,
    sss_ee,
    pagibig_ee,
    withholding_tax,
    total_mandatory_deductions,
    manual_deductions,
    total_deductions,
    net_pay,
    total_pay: net_pay,
  }
}

export function computePayroll(
  employees: EmployeeRow[],
  attendanceByEmployee: Record<string, AttendanceRow[]>,
  settings: SettingsRow,
  manualDeductionsByEmployee: Record<string, number> = {}
): PayrollComputationResult[] {
  return employees.map((employee) => {
    const records = attendanceByEmployee[employee.id] || []
    const manualAmount = manualDeductionsByEmployee[employee.id] ?? 0
    return computeEmployeePayroll({ employee, attendanceRecords: records, settings }, manualAmount)
  })
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
  }).format(amount)
}

export function formatHours(hours: number): string {
  return `${hours.toFixed(2)} hrs`
}
