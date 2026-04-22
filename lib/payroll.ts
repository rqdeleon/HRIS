import { AttendanceRow, EmployeeRow, PayrollComputationInput, PayrollComputationResult, SettingsRow } from '@/types'
import { effectiveHours } from './shifts'

/**
 * Compute hours worked from time_in and time_out strings (HH:MM:SS format).
 * Handles overnight shifts where time_out < time_in by adding 24h.
 */
export function computeHoursWorked(timeIn: string, timeOut: string): number {
  const [inH, inM] = timeIn.split(':').map(Number)
  const [outH, outM] = timeOut.split(':').map(Number)

  let inMinutes  = inH  * 60 + inM
  let outMinutes = outH * 60 + outM

  // Handle overnight work (e.g. time_in=23:00, time_out=07:00)
  if (outMinutes <= inMinutes) {
    outMinutes += 1440 // add 24 hours
  }

  const diffMinutes = outMinutes - inMinutes
  if (diffMinutes <= 0) return 0

  return Math.round((diffMinutes / 60) * 100) / 100
}

/**
 * Compute payroll for a single employee.
 * Deducts tardiness from hours_worked before applying regular/overtime split.
 */
export function computeEmployeePayroll(
  input: PayrollComputationInput
): PayrollComputationResult {
  const { employee, attendanceRecords, settings } = input
  const {
    regular_hours_per_day,
    overtime_multiplier,
    enable_overtime,
  } = settings

  let totalRegularHours  = 0
  let totalOvertimeHours = 0
  let totalTardinessHours = 0

  for (const record of attendanceRecords) {
    if (!record.hours_worked) continue

    // Deduct tardiness — effectiveHours is clamped to ≥ 0
    const tardinessMinutes = record.tardiness_minutes ?? 0
    const dailyHours = effectiveHours(record.hours_worked, tardinessMinutes)
    totalTardinessHours += tardinessMinutes / 60

    if (dailyHours <= 0) continue

    if (dailyHours <= regular_hours_per_day) {
      totalRegularHours += dailyHours
    } else {
      totalRegularHours += regular_hours_per_day
      if (enable_overtime) {
        totalOvertimeHours += dailyHours - regular_hours_per_day
      } else {
        // Overtime disabled — treat excess as regular
        totalRegularHours += dailyHours - regular_hours_per_day
      }
    }
  }

  // Round everything to 2 decimal places
  totalRegularHours   = Math.round(totalRegularHours  * 100) / 100
  totalOvertimeHours  = Math.round(totalOvertimeHours * 100) / 100

  const regular_pay  = Math.round(totalRegularHours  * employee.hourly_rate * 100) / 100
  const overtime_pay = Math.round(
    totalOvertimeHours * employee.hourly_rate * overtime_multiplier * 100
  ) / 100
  const total_pay = Math.round((regular_pay + overtime_pay) * 100) / 100

  return {
    employee_id: employee.id,
    regular_hours:  totalRegularHours,
    overtime_hours: totalOvertimeHours,
    regular_pay,
    overtime_pay,
    total_pay,
  }
}

/**
 * Compute payroll for multiple employees
 */
export function computePayroll(
  employees: EmployeeRow[],
  attendanceByEmployee: Record<string, AttendanceRow[]>,
  settings: SettingsRow
): PayrollComputationResult[] {
  return employees.map((employee) => {
    const records = attendanceByEmployee[employee.id] || []
    return computeEmployeePayroll({ employee, attendanceRecords: records, settings })
  })
}

/**
 * Format currency in PHP
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
  }).format(amount)
}

/**
 * Format hours to 2 decimal places with label
 */
export function formatHours(hours: number): string {
  return `${hours.toFixed(2)} hrs`
}
