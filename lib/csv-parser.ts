import Papa from 'papaparse'
import { z } from 'zod'
import { CSVAttendanceRow, CSVError, CSVParseResult, CSVWarning, EmployeeRow, ParsedAttendanceRecord, ShiftRow } from '@/types'
import { computeHoursWorked } from './payroll'
import { assignShift, computeTardiness } from './shifts'

const csvRowSchema = z.object({
  employee_email: z.email('Invalid email format'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD format'),
  time_in: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'time_in must be HH:MM or HH:MM:SS'),
  time_out: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'time_out must be HH:MM or HH:MM:SS'),
})

/**
 * Parse and validate attendance CSV file.
 * Now auto-assigns a shift and computes tardiness for each record.
 */
export async function parseAttendanceCSV(
  file: File,
  employees: EmployeeRow[],
  shifts: ShiftRow[] = [],
): Promise<CSVParseResult> {
  return new Promise((resolve) => {
    const employeeMap = new Map(employees.map((e) => [e.email?.toLowerCase(), e]))
    const seenKeys    = new Set<string>()

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => header.trim().toLowerCase().replace(/\s+/g, '_'),
      complete: (results) => {
        const valid: ParsedAttendanceRecord[] = []
        const errors: CSVError[]   = []
        const warnings: CSVWarning[] = []

        const rows = results.data as Record<string, string>[]

        if (rows.length === 0) {
          errors.push({ row: 0, message: 'CSV file is empty or has no data rows' })
          resolve({ valid, errors, warnings })
          return
        }

        rows.forEach((row, index) => {
          const rowNum = index + 2

          const parsed = csvRowSchema.safeParse({
            employee_email: row['employee_email']?.trim(),
            date:           row['date']?.trim(),
            time_in:        row['time_in']?.trim(),
            time_out:       row['time_out']?.trim(),
          } as CSVAttendanceRow)
        
          if (!parsed.success) {
              errors.push({
                row: rowNum,
                field: parsed.error.name,
                message: parsed.error.message,
                data: row as Record<string, string>,
              })
            return
          }

          const { employee_email, date, time_in, time_out } = parsed.data

          const employee = employeeMap.get(employee_email.toLowerCase())
          if (!employee) {
            errors.push({
              row: rowNum,
              field: 'employee_email',
              message: `Employee not found: ${employee_email}`,
              data: row as Record<string, string>,
            })
            return
          }

          const dupKey = `${employee.id}:${date}`
          if (seenKeys.has(dupKey)) {
            warnings.push({
              row: rowNum,
              message: `Duplicate entry for ${employee.name} on ${date} — skipped`,
              data: row as Record<string, string>,
            })
            return
          }
          seenKeys.add(dupKey)

          // Normalise time strings to HH:MM:SS
          const normalizeTime = (t: string) => (t.length === 5 ? `${t}:00` : t)
          const normalizedTimeIn  = normalizeTime(time_in)
          const normalizedTimeOut = normalizeTime(time_out)

          // ── Hours worked (overnight-safe) ──────────────────
          const hours_worked = computeHoursWorked(normalizedTimeIn, normalizedTimeOut)

          if (hours_worked <= 0) {
            warnings.push({
              row: rowNum,
              message: `Zero or negative hours for ${employee.name} on ${date} — time_out may be before time_in`,
              data: row as Record<string, string>,
            })
          }

          // ── Shift assignment ───────────────────────────────
          const assignedShift = assignShift(normalizedTimeIn, shifts)

          if (shifts.length > 0 && !assignedShift) {
            warnings.push({
              row: rowNum,
              message: `No matching shift found for ${employee.name} at ${time_in} on ${date} — shift left unassigned`,
              data: row as Record<string, string>,
            })
          }

          // ── Tardiness ─────────────────────────────────────
          const tardiness_minutes = assignedShift
            ? computeTardiness(normalizedTimeIn, assignedShift)
            : 0

          valid.push({
            employee_id:       employee.id,
            employee_name:     employee.name,
            employee_email:    employee.email ?? 'none',
            date,
            time_in:           normalizedTimeIn,
            time_out:          normalizedTimeOut,
            hours_worked,
            shift_id:          assignedShift?.id ?? null,
            shift_name:        assignedShift?.name ?? null,
            is_manual_shift:   false,
            tardiness_minutes,
          })
        })

        resolve({ valid, errors, warnings })
      },
      error: (error) => {
        resolve({
          valid: [],
          errors: [{ row: 0, message: `CSV parse error: ${error.message}` }],
          warnings: [],
        })
      },
    })
  })
}

/**
 * Generate a sample CSV for download
 */
export function generateSampleCSV(): string {
  const rows = [
    'employee_email,date,time_in,time_out',
    'juan.dela.cruz@company.com,2024-01-15,08:00,17:00',
    'maria.santos@company.com,2024-01-15,08:30,18:30',
    'jose.reyes@company.com,2024-01-15,07:00,15:00',
  ]
  return rows.join('\n')
}
