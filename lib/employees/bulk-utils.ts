/**
 * lib/employees/bulk-utils.ts
 *
 * Core utility functions for bulk employee upload:
 *   parseFile()      – parse CSV or XLSX → raw rows
 *   validateRows()   – validate each row, return errors
 *   detectChanges()  – compare upload vs DB, classify each row
 *   applyChanges()   – execute DB operations (insert / update only changed fields)
 */

import * as XLSX from 'xlsx'
import { BulkUploadRow, BulkRowResult, BulkSyncSummary, EmployeeRow, DepartmentRow } from '@/types'

// ─── Column header aliases ────────────────────────────────────────────────────
// Maps every likely header spelling → our canonical field name
const HEADER_MAP: Record<string, keyof BulkUploadRow> = {
  // employee_id
  'employee_id': 'employee_id',
  'employeeid': 'employee_id',
  'id': 'employee_id',
  'emp_id': 'employee_id',
  'employee id': 'employee_id',

  // name
  'name': 'name',
  'full_name': 'name',
  'fullname': 'name',
  'full name': 'name',
  'employee_name': 'name',
  'employee name': 'name',

  // email
  'email': 'email',
  'email_address': 'email',
  'email address': 'email',

  // phone
  'phone': 'phone_number',
  'phone_number': 'phone_number',
  'phone number': 'phone_number',
  'mobile': 'phone_number',
  'contact': 'phone_number',
  'contact_number': 'phone_number',
  'contact number': 'phone_number',

  // birthday
  'birth_day': 'birth_day',
  'birthday': 'birth_day',
  'birth day': 'birth_day',
  'date_of_birth': 'birth_day',
  'dob': 'birth_day',

  // department
  'department': 'department',
  'dept': 'department',

  // position
  'position': 'position',
  'job_title': 'position',
  'job title': 'position',
  'title': 'position',

  // hourly_rate
  'hourly_rate': 'hourly_rate',
  'hourly rate': 'hourly_rate',
  'rate': 'hourly_rate',
  'rate_per_hour': 'hourly_rate',
  'rate/hr': 'hourly_rate',

  // hourly_rate (extra alias for exported header "Hourly Rate (PHP)")
  'hourly rate (php)': 'hourly_rate',

  // date_hired
  'date_hired':   'date_hired',
  'date hired':   'date_hired',
  'hire_date':    'date_hired',
  'hire date':    'date_hired',
  'hired_date':   'date_hired',
  'hired date':   'date_hired',
  'date of hire': 'date_hired',

  // contract_end_date
  'contract_end_date':  'contract_end_date',
  'contract end date':  'contract_end_date',
  'contract_end':       'contract_end_date',
  'contract end':       'contract_end_date',

  // employment_type
  'employment_type': 'employment_type',
  'employment type': 'employment_type',
  'emp_type':        'employment_type',
  'emp type':        'employment_type',

  // gov IDs
  'sss_number': 'sss_number',
  'sss': 'sss_number',
  'sss number': 'sss_number',

  'philhealth_number': 'philhealth_number',
  'philhealth': 'philhealth_number',
  'philhealth number': 'philhealth_number',

  'pagibig_number': 'pagibig_number',
  'pagibig': 'pagibig_number',
  'pag-ibig': 'pagibig_number',
  'pagibig number': 'pagibig_number',
  'pag-ibig number': 'pagibig_number',

  'tin_id': 'tin_id',
  'tin': 'tin_id',
  'tin number': 'tin_id',
  'tin_number': 'tin_id',
  'tin id': 'tin_id',
}

// ─── parseFile ────────────────────────────────────────────────────────────────
/**
 * Accepts a File object (CSV or XLSX).
 * Returns an array of raw key→value objects with normalised column names.
 */
export async function parseFile(file: File): Promise<Record<string, string>[]> {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true })
  const sheetName = workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]

  // sheet_to_json with header:1 gives us raw arrays
  const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  })

  if (raw.length < 2) return []

  // First row = headers
  const headers = (raw[0] as string[]).map((h) =>
    String(h ?? '').toLowerCase().trim()
  )

  const rows: Record<string, string>[] = []

  for (let i = 1; i < raw.length; i++) {
    const cells = raw[i] as unknown[]

    // Skip fully empty rows
    const allEmpty = cells.every((c) => c === '' || c === null || c === undefined)
    if (allEmpty) continue

    const obj: Record<string, string> = {}
    headers.forEach((header, idx) => {
      const canonicalKey = HEADER_MAP[header]
      if (canonicalKey) {
        const val = cells[idx]
        if (val instanceof Date) {
          // Format dates as YYYY-MM-DD
          obj[canonicalKey] = val.toISOString().slice(0, 10)
        } else {
          obj[canonicalKey] = String(val ?? '').trim()
        }
      }
    })
    rows.push(obj)
  }

  return rows
}

// ─── normaliseRow ─────────────────────────────────────────────────────────────
const VALID_EMPLOYMENT_TYPES = ['regular', 'contractual', 'project-based', 'probationary'] as const

export function normaliseRow(raw: Record<string, string>): BulkUploadRow {
  const hourlyRaw = raw['hourly_rate']
  const hourly = hourlyRaw ? parseFloat(hourlyRaw.replace(/[^\d.]/g, '')) : null

  const empTypeRaw = (raw['employment_type'] ?? '').toLowerCase().trim()
  const employment_type = VALID_EMPLOYMENT_TYPES.includes(empTypeRaw as typeof VALID_EMPLOYMENT_TYPES[number])
    ? (empTypeRaw as 'regular' | 'contractual' | 'project-based' | 'probationary')
    : null

  return {
    employee_id:        (raw['employee_id']        || '').trim(),
    name:               (raw['name']               || '').trim(),
    email:              raw['email']               ? raw['email'].trim()               : null,
    phone_number:       raw['phone_number']        ? raw['phone_number'].trim()        : null,
    birth_day:          raw['birth_day']           ? raw['birth_day'].trim()           : null,
    date_hired:         raw['date_hired']          ? raw['date_hired'].trim()          : null,
    contract_end_date:  raw['contract_end_date']   ? raw['contract_end_date'].trim()   : null,
    employment_type,
    department:         raw['department']          ? raw['department'].trim()          : null,
    position:           raw['position']            ? raw['position'].trim()            : null,
    hourly_rate:        !isNaN(hourly as number) && hourly !== null ? hourly : null,
    sss_number:         raw['sss_number']          ? raw['sss_number'].trim()          : null,
    philhealth_number:  raw['philhealth_number']   ? raw['philhealth_number'].trim()   : null,
    pagibig_number:     raw['pagibig_number']      ? raw['pagibig_number'].trim()      : null,
    tin_id:             raw['tin_id']              ? raw['tin_id'].trim()              : null,
  }
}

// ─── validateRows ─────────────────────────────────────────────────────────────
/**
 * Validates each row and returns an array of BulkRowResult (pre-change-detection).
 * Only marks as 'error' here. Change type will be filled by detectChanges().
 */
export function validateRows(
  rows: BulkUploadRow[],
  departmentNames: string[]  // valid department names (lowercase for comparison)
): { row: BulkUploadRow; errors: string[] }[] {
  const seenIds = new Set<string>()
  const deptLower = departmentNames.map((d) => d.toLowerCase())

  return rows.map((row) => {
    const errors: string[] = []

    // Required: employee_id
    if (!row.employee_id) {
      errors.push('Employee ID is required')
    } else if (seenIds.has(row.employee_id.toLowerCase())) {
      errors.push(`Duplicate Employee ID "${row.employee_id}" in upload`)
    } else {
      seenIds.add(row.employee_id.toLowerCase())
    }

    // Required: name
    if (!row.name) {
      errors.push('Name is required')
    }

    // Optional email: validate format if present
    if (row.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(row.email)) {
        errors.push(`Invalid email address: "${row.email}"`)
      }
    }

    // Optional phone: basic format validation
    if (row.phone_number) {
      const phoneClean = row.phone_number.replace(/[\s\-().+]/g, '')
      if (!/^\d{7,15}$/.test(phoneClean)) {
        errors.push(`Invalid phone number format: "${row.phone_number}"`)
      }
    }

    // Optional hourly_rate: must be positive number if provided
    if (row.hourly_rate !== null && row.hourly_rate !== undefined) {
      if (isNaN(row.hourly_rate) || row.hourly_rate < 0) {
        errors.push('Hourly rate must be a positive number')
      }
    }

    // Department: warn but don't block (will be unassigned)
    // (no error — we'll assign null if not found)

    return { row, errors }
  })
}

// ─── hasChanges ──────────────────────────────────────────────────────────────
/**
 * Compare an existing DB row with an incoming upload row.
 * Returns list of field names that have changed.
 */
export function hasChanges(
  existing: EmployeeRow,
  incoming: BulkUploadRow,
  departmentMap: Record<string, string>  // dept name (lowercase) → dept id
): { changed: boolean; changedFields: string[] } {
  const changedFields: string[] = []

  const check = (field: string, existingVal: unknown, incomingVal: unknown) => {
    // Treat null, undefined, '' as equivalent "empty" values
    const eNorm = existingVal == null || existingVal === '' ? null : existingVal
    const iNorm = incomingVal == null || incomingVal === '' ? null : incomingVal
    if (eNorm !== iNorm) changedFields.push(field)
  }

  // Only compare fields that are present in the upload (non-null fields matter)
  check('name', existing.name, incoming.name || null)

  // Email – only update if provided in upload
  if (incoming.email !== null && incoming.email !== undefined) {
    check('email', existing.email, incoming.email)
  }

  if (incoming.phone_number !== null && incoming.phone_number !== undefined) {
    check('phone_number', existing.phone_number, incoming.phone_number)
  }

  if (incoming.birth_day !== null && incoming.birth_day !== undefined) {
    check('birth_day', existing.birth_day, incoming.birth_day)
  }

  if (incoming.date_hired !== null && incoming.date_hired !== undefined) {
    check('date_hired', existing.date_hired, incoming.date_hired)
  }

  if (incoming.contract_end_date !== null && incoming.contract_end_date !== undefined) {
    check('contract_end_date', existing.contract_end_date, incoming.contract_end_date)
  }

  if (incoming.employment_type !== null && incoming.employment_type !== undefined) {
    check('employment_type', existing.employment_type, incoming.employment_type)
  }

  if (incoming.position !== null && incoming.position !== undefined) {
    check('position', existing.position, incoming.position)
  }

  if (incoming.hourly_rate !== null && incoming.hourly_rate !== undefined) {
    check('hourly_rate', existing.hourly_rate, incoming.hourly_rate)
  }

  if (incoming.sss_number !== null && incoming.sss_number !== undefined) {
    check('sss_number', existing.sss_number, incoming.sss_number)
  }

  if (incoming.philhealth_number !== null && incoming.philhealth_number !== undefined) {
    check('philhealth_number', existing.philhealth_number, incoming.philhealth_number)
  }

  if (incoming.pagibig_number !== null && incoming.pagibig_number !== undefined) {
    check('pagibig_number', existing.pagibig_number, incoming.pagibig_number)
  }

  if (incoming.tin_id !== null && incoming.tin_id !== undefined) {
    check('tin_id', existing.tin_id, incoming.tin_id)
  }

  // Department: compare by name
  if (incoming.department !== null && incoming.department !== undefined) {
    const existingDeptId = existing.department_id ?? null
    const incomingDeptId = departmentMap[incoming.department.toLowerCase()] ?? null
    if (existingDeptId !== incomingDeptId) changedFields.push('department')
  }

  return { changed: changedFields.length > 0, changedFields }
}

// ─── detectChanges ───────────────────────────────────────────────────────────
/**
 * Full change detection: classifies each upload row as new / updated / unchanged / error.
 * Also detects deleted rows (DB rows not in upload).
 */
export function detectChanges(
  uploadRows: BulkUploadRow[],
  validationResults: { row: BulkUploadRow; errors: string[] }[],
  dbEmployees: EmployeeRow[],
  departments: DepartmentRow[],
): BulkSyncSummary {
  // Build lookups
  const dbMap = new Map<string, EmployeeRow>()
  for (const emp of dbEmployees) {
    dbMap.set(emp.employee_id.toLowerCase(), emp)
  }

  const departmentMap: Record<string, string> = {}
  for (const d of departments) {
    departmentMap[d.name.toLowerCase()] = d.id
  }

  const uploadIds = new Set<string>()
  const results: BulkRowResult[] = []

  for (let i = 0; i < validationResults.length; i++) {
    const { row, errors } = validationResults[i]

    if (errors.length > 0) {
      results.push({
        rowIndex: i + 2, // +2 because row 1 is header
        changeType: 'error',
        data: row,
        errors,
      })
      continue
    }

    const idKey = row.employee_id.toLowerCase()
    uploadIds.add(idKey)
    const existing = dbMap.get(idKey)

    if (!existing) {
      // NEW
      results.push({
        rowIndex: i + 2,
        changeType: 'new',
        data: row,
        errors: [],
      })
    } else {
      // Check for changes
      const { changed, changedFields } = hasChanges(existing, row, departmentMap)
      results.push({
        rowIndex: i + 2,
        changeType: changed ? 'updated' : 'unchanged',
        data: row,
        errors: [],
        changedFields,
        existingId: existing.id,
      })
    }
  }

  // Detect deleted (in DB but not in upload) - mark as 'deleted' for confirmation
  for (const emp of dbEmployees) {
    if (!uploadIds.has(emp.employee_id.toLowerCase())) {
      results.push({
        rowIndex: -1,  // not a file row
        changeType: 'deleted',
        data: {
          employee_id: emp.employee_id,
          name: emp.name,
          email: emp.email,
          phone_number: emp.phone_number,
          department: emp.department,
          position: emp.position,
          hourly_rate: emp.hourly_rate,
        },
        errors: [],
        existingId: emp.id,
      })
    }
  }

  return {
    newCount:       results.filter((r) => r.changeType === 'new').length,
    updatedCount:   results.filter((r) => r.changeType === 'updated').length,
    unchangedCount: results.filter((r) => r.changeType === 'unchanged').length,
    errorCount:     results.filter((r) => r.changeType === 'error').length,
    deletedCount:   results.filter((r) => r.changeType === 'deleted').length,
    rows: results,
  }
}

// ─── generateTemplate ─────────────────────────────────────────────────────────
/**
 * Generates a template XLSX file with all supported columns.
 * Returns as a Blob.
 */
export function generateTemplate(): Blob {
  const headers = [
    'employee_id', 'name', 'email', 'phone_number', 'birth_day',
    'date_hired', 'contract_end_date', 'employment_type',
    'department', 'position', 'hourly_rate',
    'sss_number', 'philhealth_number', 'pagibig_number', 'tin_id',
  ]

  const example = [
    'EMP-000001', 'Juan Dela Cruz', 'juan@company.com', '09171234567', '1990-01-15',
    '2020-06-01', '', 'regular',
    'Engineering', 'Software Engineer', '150.00',
    '01-2345678-9', '1234-5678-9012', '1234-5678-9012', '123-456-789-000',
  ]

  const ws = XLSX.utils.aoa_to_sheet([headers, example])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Employees')

  // Style header row widths
  ws['!cols'] = headers.map(() => ({ wch: 20 }))

  const xlsxData = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  return new Blob([xlsxData], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

// ─── generateExport ───────────────────────────────────────────────────────────
/**
 * Generates an export XLSX of employees with all fields.
 */
export function generateExport(employees: (EmployeeRow & { departments?: { name: string } | null })[]): Blob {
  const headers = [
    'Employee ID', 'Name', 'Email', 'Phone Number', 'Birthday',
    'Date Hired', 'Contract End Date', 'Employment Type',
    'Department', 'Position', 'Hourly Rate',
    'SSS Number', 'PhilHealth Number', 'Pagibig Number', 'TIN Number',
    'Date Added',
  ]

  const rows = employees.map((e) => [
    e.employee_id,
    e.name,
    e.email ?? '',
    e.phone_number ?? '',
    e.birth_day ?? '',
    e.date_hired ?? '',
    e.contract_end_date ?? '',
    e.employment_type ?? '',
    e.departments?.name ?? e.department ?? '',
    e.position ?? '',
    e.hourly_rate,
    e.sss_number ?? '',
    e.philhealth_number ?? '',
    e.pagibig_number ?? '',
    e.tin_id ?? '',
    new Date(e.created_at).toLocaleDateString('en-PH'),
  ])

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows])
  ws['!cols'] = [
    { wch: 14 }, { wch: 22 }, { wch: 28 }, { wch: 16 }, { wch: 14 },
    { wch: 14 }, { wch: 18 }, { wch: 16 },
    { wch: 16 }, { wch: 20 }, { wch: 14 },
    { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 14 },
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Employees')

  const xlsxData = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  return new Blob([xlsxData], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}
