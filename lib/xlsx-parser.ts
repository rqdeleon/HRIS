/**
 * lib/xlsx-parser.ts
 *
 * Smart biometric XLSX parser for the HRIS system.
 * Handles the ESJ Daily Time Record format detected from file analysis:
 *
 * Sheet: "Daily Time Record"
 * Row 0:  Title row
 * Row 1:  Start Date: <date>
 * Row 2:  End Date:   <date>
 * Row 4:  Header: Employee No. | Employee Name | Date | Day | IN | OUT | IN | OUT | Next day | Hours Work
 * Row 5+: Data — employee block rows (A/B filled on first row of each employee block)
 *
 * Column mapping (0-indexed):
 *   0 = Employee No.   (filled only on first row of each employee block)
 *   1 = Employee Name  (filled only on first row of each employee block)
 *   2 = Date           (DD-Mon format, e.g. "11-Jul")
 *   3 = Day            (Mon/Tue/Wed/Thu/Fri/Sat/Sun)
 *   4 = IN (col E)     = time_in
 *   5 = OUT (col F)    = unused in this format
 *   6 = IN (col G)     = unused in this format
 *   7 = OUT (col H)    = time_out
 *   8 = Next day       = boolean flag for overnight
 *   9 = Hours Work     = decimal hours (pre-computed by machine)
 */

import * as XLSX from 'xlsx'
import { EmployeeRow, ShiftRow, ParsedAttendanceRecord } from '@/types'
import { assignShift, computeTardiness } from '@/lib/shifts'
import { computeHoursWorked } from '@/lib/payroll'

// ─── Public types ─────────────────────────────────────────────

export type XLSXAnalysis = {
  format: 'esj_daily_time_record' | 'generic_csv_style' | 'unknown'
  sheetName: string
  reportPeriod: { start: string | null; end: string | null }
  totalRows: number
  dataRows: number
  employeesDetected: DetectedEmployee[]
  columnMap: ColumnMap
  issues: AnalysisIssue[]
  warnings: AnalysisWarning[]
  canProceed: boolean
  requiresClarification: boolean
  clarificationQuestions: string[]
}

export type DetectedEmployee = {
  rawId: string           // e.g. "624"
  rawName: string         // e.g. ", ARROFO MA. ELLAINE"
  normalizedName: string  // e.g. "ARROFO, MA. ELLAINE"
  rowStart: number
  rowEnd: number
  dateCount: number
  recordsWithData: number
}

export type ColumnMap = {
  employeeNo: number
  employeeName: number
  date: number
  day: number
  timeIn: number
  timeOut: number
  nextDay: number | null
  hoursWork: number | null
}

export type AnalysisIssue = {
  severity: 'error' | 'warning' | 'info'
  code: string
  message: string
  affectedRows?: number[]
}

export type AnalysisWarning = {
  row: number
  type: 'missing_time_out' | 'missing_time_in' | 'weekend_record' | 'zero_hours' | 'unknown_employee' | 'name_format_issue'
  message: string
  data?: Record<string, string>
}

export type XLSXParseResult = {
  valid: ParsedAttendanceRecord[]
  skipped: SkippedRow[]
  unknownEmployees: UnknownEmployee[]
  analysis: XLSXAnalysis
  summary: ParseSummary
}

export type SkippedRow = {
  row: number
  reason: string
  data: Record<string, string>
}

export type UnknownEmployee = {
  rawId: string
  rawName: string
  normalizedName: string
  recordCount: number
}

export type ParseSummary = {
  totalDataRows: number
  validRecords: number
  skippedRows: number
  unknownEmployees: number
  missingTimeOut: number
  missingTimeIn: number
  weekendRecords: number
  duplicatesSkipped: number
}

// ─── Utility helpers ──────────────────────────────────────────

/**
 * Normalize the messy employee name formats found in this file:
 *   ", ARROFO MA. ELLAINE "  → "ARROFO MA. ELLAINE"
 *   ", Mayuga MAarine U "    → "Mayuga MAarine U"
 *   "Gaddao,  Chabelita "   → "Gaddao, Chabelita"
 */
export function normalizeEmployeeName(raw: string): string {
  return raw
    .replace(/^[,\s]+/, '')   // strip leading commas/spaces
    .replace(/\s+/g, ' ')     // collapse multiple spaces
    .trim()
}

/**
 * Parse "DD-Mon" date string with a reference year.
 * e.g. "11-Jul" + 2025 → "2025-07-11"
 */
export function parseBiometricDate(dateStr: string, refYear: number): string | null {
  const MONTHS: Record<string, number> = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5,  jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  }
  const match = String(dateStr).trim().match(/^(\d{1,2})-([A-Za-z]{3})$/)
  if (!match) return null
  const day   = parseInt(match[1], 10)
  const month = MONTHS[match[2].toLowerCase()]
  if (!month || day < 1 || day > 31) return null
  return `${refYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * Convert 12-hour AM/PM time string to 24-hour HH:MM:SS.
 * "7:55 AM" → "07:55:00"
 * "9:02 PM" → "21:02:00"
 */
export function parseTime12h(timeStr: string): string | null {
  if (!timeStr || typeof timeStr !== 'string') return null
  const s = timeStr.trim()
  const match = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i)
  if (!match) return null
  let hour   = parseInt(match[1], 10)
  const min  = parseInt(match[2], 10)
  const sec  = parseInt(match[3] ?? '0', 10)
  const ampm = match[4].toUpperCase()
  if (ampm === 'PM' && hour !== 12) hour += 12
  if (ampm === 'AM' && hour === 12) hour = 0
  return `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

/**
 * Try to match a biometric employee (by ID or name) against HRIS employees.
 * Matching priority:
 *   1. employee_id field exact match (e.g. "624" vs "EMP-000624" — numeric part)
 *   2. Normalized name fuzzy match (uppercase, trim)
 */
export function matchEmployee(
  rawId: string,
  rawName: string,
  employees: EmployeeRow[]
): EmployeeRow | null {
  const normalizedName = normalizeEmployeeName(rawName).toUpperCase()
  const numericId = rawId.trim().replace(/\D/g, '')

  // 1. Match by numeric part of employee_id
  if (numericId) {
    const byId = employees.find((e) => {
      const empNumeric = (e.employee_id ?? '').replace(/\D/g, '')
      return empNumeric === numericId
    })
    if (byId) return byId
  }

  // 2. Exact name match (uppercase normalized)
  const byName = employees.find((e) => {
    const eName = e.name.toUpperCase().trim()
    // Try both "LASTNAME FIRSTNAME" and reversed
    return eName === normalizedName ||
      eName.includes(normalizedName.split(/[\s,]+/)[0]) ||
      normalizedName.includes(eName.split(/[\s,]+/)[0])
  })
  if (byName) return byName

  return null
}

// ─── Phase 1: Analyze ─────────────────────────────────────────

/**
 * STEP 1: Analyze the XLSX file structure WITHOUT processing it.
 * Returns a full analysis report including detected issues and questions.
 */
export async function analyzeXLSXFile(file: File): Promise<XLSXAnalysis> {
  const buffer = await file.arrayBuffer()
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false, raw: false })

  const sheetName = wb.SheetNames[0]
  const ws = wb.Sheets[sheetName]
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>[]>(ws, {
    header: 1,
    defval: '',
    raw: false,
  }) as unknown[][]

  const issues: AnalysisIssue[] = []
  const warnings: AnalysisWarning[] = []
  const clarificationQuestions: string[] = []

  // ── Detect format ────────────────────────────────────────────
  let format: XLSXAnalysis['format'] = 'unknown'
  let reportPeriod = { start: null as string | null, end: null as string | null }
  let columnMap: ColumnMap = { employeeNo: 0, employeeName: 1, date: 2, day: 3, timeIn: 4, timeOut: 7, nextDay: 8, hoursWork: 9 }
  let headerRowIndex = -1
  let refYear = new Date().getFullYear()

  // Look for the ESJ Daily Time Record signature
  const titleRow = raw[0] ? String(raw[0][0] ?? '').trim() : ''
  if (titleRow.toLowerCase().includes('daily time record')) {
    format = 'esj_daily_time_record'

    // Extract period
    for (let r = 0; r < Math.min(10, raw.length); r++) {
      const row = raw[r]
      const a = String(row[0] ?? '').trim()
      const b = String(row[1] ?? '').trim()
      if (a.toLowerCase() === 'start date' && b) {
        reportPeriod.start = b
        const d = new Date(b)
        if (!isNaN(d.getTime())) refYear = d.getFullYear()
      }
      if (a.toLowerCase() === 'end date' && b) reportPeriod.end = b

      // Find header row
      if (String(row[0] ?? '').toLowerCase().includes('employee no') ||
          String(row[2] ?? '').toLowerCase() === 'date') {
        headerRowIndex = r
      }
    }
  }

  if (format === 'unknown') {
    // Try generic CSV-style detection
    if (raw.length > 0 && raw[0]) {
      const firstRow = raw[0].map((c) => String(c ?? '').toLowerCase())
      if (firstRow.some((c) => c.includes('employee')) && firstRow.some((c) => c.includes('date'))) {
        format = 'generic_csv_style'
        headerRowIndex = 0
        clarificationQuestions.push('Could not detect biometric format. Please confirm column names for: Employee identifier, Date, Time In, Time Out.')
      } else {
        clarificationQuestions.push('Unknown file structure. Which row contains the column headers?')
        clarificationQuestions.push('Which column contains the employee identifier (name, ID, or badge number)?')
        clarificationQuestions.push('Is time-in and time-out on the same row or separate rows?')
      }
    }
  }

  // ── Detect employee blocks ───────────────────────────────────
  const employeesDetected: DetectedEmployee[] = []
  let currentEmployee: DetectedEmployee | null = null
  let dataRowCount = 0
  const dataStart = headerRowIndex + 1

  for (let r = dataStart; r < raw.length; r++) {
    const row = raw[r]
    const empNo   = String(row[columnMap.employeeNo]   ?? '').trim()
    const empName = String(row[columnMap.employeeName]  ?? '').trim()
    const dateVal = String(row[columnMap.date]          ?? '').trim()
    const timeIn  = String(row[columnMap.timeIn]        ?? '').trim()
    const timeOut = String(row[columnMap.timeOut]       ?? '').trim()
    const hours   = row[columnMap.hoursWork ?? 9]

    // New employee block starts when empNo or empName is filled
    if (empNo || (empName && empName !== '')) {
      if (currentEmployee) {
        currentEmployee.rowEnd = r - 1
        employeesDetected.push(currentEmployee)
      }
      currentEmployee = {
        rawId: empNo,
        rawName: empName,
        normalizedName: normalizeEmployeeName(empName),
        rowStart: r,
        rowEnd: r,
        dateCount: 0,
        recordsWithData: 0,
      }
    }

    if (!dateVal) continue

    dataRowCount++
    if (currentEmployee) {
      currentEmployee.dateCount++
      currentEmployee.rowEnd = r
    }

    // Check for issues
    const parsedDate = parseBiometricDate(dateVal, refYear)
    if (!parsedDate) {
      issues.push({ severity: 'warning', code: 'INVALID_DATE', message: `Row ${r}: unrecognised date "${dateVal}"`, affectedRows: [r] })
    }

    const hasTimeIn  = !!timeIn
    const hasTimeOut = !!timeOut
    const dayStr     = String(row[columnMap.day ?? 3] ?? '').trim()
    const isWeekend  = ['Sat', 'Sun'].includes(dayStr)
    const hoursNum   = typeof hours === 'number' ? hours : parseFloat(String(hours ?? '0'))

    if (hoursNum === 0 && !isWeekend && hasTimeIn) {
      warnings.push({ row: r, type: 'zero_hours', message: `Row ${r}: ${dateVal} has IN time but 0 hours worked`, data: { date: dateVal, time_in: timeIn } })
    }

    if (hasTimeIn && !hasTimeOut) {
      warnings.push({ row: r, type: 'missing_time_out', message: `Row ${r}: ${dateVal} — time_in "${timeIn}" recorded but no time_out`, data: { date: dateVal, time_in: timeIn } })
      currentEmployee && currentEmployee.recordsWithData++
    } else if (!hasTimeIn && hasTimeOut) {
      warnings.push({ row: r, type: 'missing_time_in', message: `Row ${r}: ${dateVal} — time_out recorded but no time_in`, data: { date: dateVal, time_out: timeOut } })
    } else if (hasTimeIn && hasTimeOut) {
      currentEmployee && currentEmployee.recordsWithData++
    }

    if (isWeekend && (hasTimeIn || hasTimeOut)) {
      warnings.push({ row: r, type: 'weekend_record', message: `Row ${r}: ${dateVal} (${dayStr}) — attendance recorded on weekend`, data: { date: dateVal } })
    }
  }

  if (currentEmployee) {
    currentEmployee.rowEnd = raw.length - 1
    employeesDetected.push(currentEmployee)
  }

  // ── Name format issues ───────────────────────────────────────
  for (const emp of employeesDetected) {
    if (emp.rawName.startsWith(',')) {
      issues.push({
        severity: 'info',
        code: 'NAME_FORMAT',
        message: `Employee "${emp.rawName}" has a leading comma — will be cleaned to "${emp.normalizedName}"`,
      })
    }
    if (/[a-z][A-Z]/.test(emp.rawName)) {
      issues.push({
        severity: 'info',
        code: 'NAME_TYPO',
        message: `Employee name "${emp.rawName}" may contain a typo (mixed case mid-word). Please verify.`,
      })
    }
  }

  // ── Can proceed? ─────────────────────────────────────────────
  const hasErrors = issues.some((i) => i.severity === 'error')
  const canProceed = format !== 'unknown' && !hasErrors && employeesDetected.length > 0

  if (!canProceed && clarificationQuestions.length === 0) {
    clarificationQuestions.push('The file format could not be fully determined. Please verify this is a biometric export in "Daily Time Record" format.')
  }

  return {
    format,
    sheetName,
    reportPeriod,
    totalRows: raw.length,
    dataRows: dataRowCount,
    employeesDetected,
    columnMap,
    issues,
    warnings,
    canProceed,
    requiresClarification: clarificationQuestions.length > 0,
    clarificationQuestions,
  }
}

// ─── Phase 2: Parse ───────────────────────────────────────────

/**
 * STEP 2: Parse the XLSX into structured attendance records.
 * Requires a completed analysis from Phase 1.
 * Matches employees against the HRIS database and computes shift/tardiness.
 */
export async function parseXLSXFile(
  file: File,
  analysis: XLSXAnalysis,
  employees: EmployeeRow[],
  shifts: ShiftRow[],
): Promise<XLSXParseResult> {
  const buffer = await file.arrayBuffer()
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false, raw: false })
  const ws = wb.Sheets[analysis.sheetName]
  const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: false }) as unknown[][]

  const { columnMap, reportPeriod } = analysis

  // Infer reference year from report period
  let refYear = new Date().getFullYear()
  if (reportPeriod.start) {
    const d = new Date(reportPeriod.start)
    if (!isNaN(d.getTime())) refYear = d.getFullYear()
  }

  const valid: ParsedAttendanceRecord[] = []
  const skipped: SkippedRow[] = []
  const unknownMap   = new Map<string, UnknownEmployee>()
  const seenKeys     = new Set<string>()
  let   duplicates   = 0

  // Track current employee context (blocks share employee across rows)
  let currentHrisEmployee: EmployeeRow | null = null
  let currentRawEmployee: DetectedEmployee | null = null

  const headerRowIndex = raw.findIndex((row) =>
    String(row[columnMap.employeeNo] ?? '').toLowerCase().includes('employee no') ||
    String(row[columnMap.date] ?? '').toLowerCase() === 'date'
  )
  const dataStart = Math.max(headerRowIndex + 1, 0)

  // Build row-to-employee index from analysis
  const empBlockMap = new Map<number, DetectedEmployee>()
  for (const emp of analysis.employeesDetected) {
    for (let r = emp.rowStart; r <= emp.rowEnd; r++) {
      empBlockMap.set(r, emp)
    }
  }

  for (let r = dataStart; r < raw.length; r++) {
    const row = raw[r]
    const empNo   = String(row[columnMap.employeeNo]   ?? '').trim()
    const empName = String(row[columnMap.employeeName]  ?? '').trim()
    const dateVal = String(row[columnMap.date]          ?? '').trim()
    const dayStr  = String(row[3]                       ?? '').trim()
    const timeInRaw  = String(row[columnMap.timeIn]     ?? '').trim()
    const timeOutRaw = String(row[columnMap.timeOut]    ?? '').trim()
    const nextDay    = String(row[columnMap.nextDay ?? 8] ?? '').trim()

    // New employee block?
    if (empNo || empName) {
      const matched = matchEmployee(empNo, empName, employees)
      currentHrisEmployee = matched
      currentRawEmployee  = empBlockMap.get(r) ?? null

      if (!matched) {
        const key = `${empNo}:${empName}`
        if (!unknownMap.has(key)) {
          unknownMap.set(key, { rawId: empNo, rawName: empName, normalizedName: normalizeEmployeeName(empName), recordCount: 0 })
        }
      }
    }

    // Skip if no date
    if (!dateVal) continue

    // Skip weekends with no data
    const isWeekend = ['Sat', 'Sun'].includes(dayStr)
    if (isWeekend && !timeInRaw && !timeOutRaw) continue

    // Update unknown employee count
    if (!currentHrisEmployee) {
      const key = `${empNo}:${empName}` // may be empty for non-header rows
      // find the key from the block
      const block = empBlockMap.get(r)
      if (block) {
        const bKey = `${block.rawId}:${block.rawName}`
        if (unknownMap.has(bKey)) {
          unknownMap.get(bKey)!.recordCount++
        }
      }
      skipped.push({
        row: r,
        reason: 'Employee not found in HRIS database',
        data: { emp_no: empNo || block?.rawId || '?', emp_name: empName || block?.normalizedName || '?', date: dateVal },
      })
      continue
    }

    // Parse date
    const isoDate = parseBiometricDate(dateVal, refYear)
    if (!isoDate) {
      skipped.push({ row: r, reason: `Invalid date format: "${dateVal}"`, data: { date: dateVal } })
      continue
    }

    // Skip if no time data at all
    if (!timeInRaw && !timeOutRaw) continue

    // Parse times
    const timeIn24  = timeInRaw  ? parseTime12h(timeInRaw)  : null
    const timeOut24 = timeOutRaw ? parseTime12h(timeOutRaw) : null

    if (timeInRaw && !timeIn24) {
      skipped.push({ row: r, reason: `Cannot parse time_in: "${timeInRaw}"`, data: { date: isoDate, time_in: timeInRaw } })
      continue
    }
    if (timeOutRaw && !timeOut24) {
      skipped.push({ row: r, reason: `Cannot parse time_out: "${timeOutRaw}"`, data: { date: isoDate, time_out: timeOutRaw } })
      continue
    }

    // Missing time_out — still record with null
    const finalTimeIn  = timeIn24  ?? '00:00:00'
    const finalTimeOut = timeOut24 // null is OK

    // Duplicate check
    const dupKey = `${currentHrisEmployee.id}:${isoDate}`
    if (seenKeys.has(dupKey)) {
      duplicates++
      skipped.push({ row: r, reason: `Duplicate: ${currentHrisEmployee.name} on ${isoDate} already in this batch`, data: { date: isoDate } })
      continue
    }
    seenKeys.add(dupKey)

    // Compute hours
    let hours_worked = 0
    if (finalTimeOut) {
      hours_worked = computeHoursWorked(finalTimeIn, finalTimeOut)
    }
    // If machine pre-computed hours are available and reasonable, prefer them
    // (they may account for breaks not captured by IN/OUT)
    // We use our computed value to stay consistent with the rest of the system.

    // Assign shift and tardiness
    const assignedShift = assignShift(finalTimeIn, shifts)
    const tardiness_minutes = assignedShift ? computeTardiness(finalTimeIn, assignedShift) : 0

    valid.push({
      employee_id:       currentHrisEmployee.id,
      employee_name:     currentHrisEmployee.name,
      employee_email:    currentHrisEmployee.email,
      date:              isoDate,
      time_in:           finalTimeIn,
      time_out:          finalTimeOut ?? '',
      hours_worked,
      shift_id:          assignedShift?.id ?? null,
      shift_name:        assignedShift?.name ?? null,
      is_manual_shift:   false,
      tardiness_minutes,
    })
  }

  const summary: ParseSummary = {
    totalDataRows:     analysis.dataRows,
    validRecords:      valid.length,
    skippedRows:       skipped.length,
    unknownEmployees:  unknownMap.size,
    missingTimeOut:    analysis.warnings.filter((w) => w.type === 'missing_time_out').length,
    missingTimeIn:     analysis.warnings.filter((w) => w.type === 'missing_time_in').length,
    weekendRecords:    valid.filter((r) => {
      const d = new Date(r.date); return d.getDay() === 0 || d.getDay() === 6
    }).length,
    duplicatesSkipped: duplicates,
  }

  return {
    valid,
    skipped,
    unknownEmployees: Array.from(unknownMap.values()),
    analysis,
    summary,
  }
}
