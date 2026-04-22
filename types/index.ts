// ─── Role ───────────────────────────────────────────────
export type AppRole = 'Viewer' | 'User' | 'Moderator' | 'Admin'

// ─── Permission types ───────────────────────────────────
export type Resource = 'attendance' | 'employees' | 'payrolls'
export type Action = 'create' | 'read' | 'update' | 'delete'

export interface Permission {
  resource: Resource
  action: Action
  condition?: 'own' | 'any'
}

// ─── Profile ───────────────────────────────────────────────
export type ProfileRow = {
  id: string
  email: string
  role: AppRole
  name: string
  position: string
  created_at: string
  updated_at: string
}

// ─── Department ───────────────────────────────────────────────
export type DepartmentRow = {
  id: string
  name: string
  created_at: string
}

// ─── Shift ────────────────────────────────────────────────────
export type ShiftRow = {
  id: string
  name: string
  start_time: string
  end_time: string
  is_overnight: boolean
  created_at: string
}

// ─── Employee (expanded) ─────────────────────────────────────
export type EmployeeRow = {
  id: string
  employee_id: string          // display ID e.g. "EMP-000001"
  name: string
  email?: string | null        // NOW OPTIONAL
  phone_number?: string | null // NEW FIELD
  hourly_rate: number
  position?: string | null
  department?: string | null    // legacy text column (still exists)
  department_id?: string | null // FK to departments table
  birth_day?: string | null
  sss_number?: string | null
  philhealth_number?: string | null
  pagibig_number?: string | null
  tin_id?: string | null
  created_at: string
}

// ─── Employee with department name joined ────────────────────
export type EmployeeWithDepartment = EmployeeRow & {
  department_name: string
}

// ─── Bulk upload types ───────────────────────────────────────
export type BulkUploadRow = {
  employee_id: string
  name: string
  email?: string | null
  phone_number?: string | null
  birth_day?: string | null
  department?: string | null
  position?: string | null
  hourly_rate?: number | null
  sss_number?: string | null
  philhealth_number?: string | null
  pagibig_number?: string | null
  tin_id?: string | null
}

export type ChangeType = 'new' | 'updated' | 'unchanged' | 'error' | 'deleted'

export type BulkRowResult = {
  rowIndex: number
  changeType: ChangeType
  data: BulkUploadRow
  errors: string[]
  changedFields?: string[]   // which fields differ from DB
  existingId?: string        // DB row UUID (for updates)
}

export type BulkSyncSummary = {
  newCount: number
  updatedCount: number
  unchangedCount: number
  errorCount: number
  deletedCount: number
  rows: BulkRowResult[]
}

// ─── Attendance (raw row) ────────────────────────────────────
export type AttendanceRow = {
  id: string
  employee_id: string
  date: string
  time_in: string
  time_out: string | null
  hours_worked: number | null
  shift_id: string | null
  is_manual_shift: boolean
  tardiness_minutes: number
  created_at: string
}

// ─── Attendance detail view ──────────────────────────────────
export type AttendanceDetailRow = {
  id: string
  employee_id: string
  date: string
  time_in: string
  time_out: string | null
  hours_worked: number | null
  shift_id: string | null
  is_manual_shift: boolean
  tardiness_minutes: number
  created_at: string
  employee_code: string
  employee_name: string
  employee_email: string
  employee_department: string | null
  shift_name: string | null
  shift_start_time: string | null
  shift_end_time: string | null
  shift_is_overnight: boolean | null
}

// ─── Payroll ─────────────────────────────────────────────────
export type PayrollRunRow = {
  id: string
  start_date: string
  end_date: string
  status: 'draft' | 'approved'
  approved_by: string | null
  approved_at: string | null
  signature_url: string | null
  created_at: string
}

export type PayrollItemRow = {
  id: string
  payroll_run_id: string
  employee_id: string
  regular_hours: number
  overtime_hours: number
  regular_pay: number
  overtime_pay: number
  total_pay: number
  created_at: string
}

export type PayrollSummaryRow = PayrollItemRow & {
  employee_uuid: string
  employee_code: string
  employee_name: string
  employee_email: string
  employee_department: string | null
  hourly_rate: number
  start_date: string
  end_date: string
  payroll_status: 'draft' | 'approved'
}

// ─── Settings (expanded with company info) ───────────────────
export type SettingsRow = {
  id: number
  // Payroll
  default_hourly_rate: number
  overtime_multiplier: number
  enable_overtime: boolean
  regular_hours_per_day: number
  minimum_hours_per_day: number
  payroll_frequency: 'weekly' | 'bi-weekly' | 'semi-monthly' | 'monthly'
  payroll_period_days: number
  // Company info
  company_name: string | null
  company_email: string | null
  company_address: string | null
  updated_at: string
}

// ─── CSV parsing ─────────────────────────────────────────────
export type CSVAttendanceRow = {
  employee_email: string
  date: string
  time_in: string
  time_out: string
}

export type CSVParseResult = {
  valid: ParsedAttendanceRecord[]
  errors: CSVError[]
  warnings: CSVWarning[]
}

export type ParsedAttendanceRecord = {
  employee_id: string
  employee_name: string
  employee_email: string | null | undefined
  date: string
  time_in: string
  time_out: string
  hours_worked: number
  shift_id: string | null
  shift_name: string | null
  is_manual_shift: boolean
  tardiness_minutes: number
}

export type CSVError = {
  row: number
  field?: string
  message: string
  data?: Record<string, string>
}

export type CSVWarning = {
  row: number
  message: string
  data?: Record<string, string>
}

// ─── Payroll computation ─────────────────────────────────────
export type PayrollComputationInput = {
  employee: EmployeeRow
  attendanceRecords: AttendanceRow[]
  settings: SettingsRow
}

export type PayrollComputationResult = {
  employee_id: string
  regular_hours: number
  overtime_hours: number
  regular_pay: number
  overtime_pay: number
  total_pay: number
}

// ─── Dashboard analytics ─────────────────────────────────────
export type DeptCount = { department: string; count: number }
export type DeptTardiness = { department: string; late_days: number }
export type UpcomingBirthday = {
  id: string
  name: string
  employee_code: string
  birth_day: string
  department: string
  days_until: number
}

// ─── Supabase DB types ───────────────────────────────────────
export type Database = {
  public: {
    Tables: {
      departments: {
        Row: DepartmentRow
        Insert: Omit<DepartmentRow, 'id' | 'created_at'>
        Update: Partial<Omit<DepartmentRow, 'id' | 'created_at'>>
      }
      shifts: {
        Row: ShiftRow
        Insert: Omit<ShiftRow, 'id' | 'created_at'>
        Update: Partial<Omit<ShiftRow, 'id' | 'created_at'>>
      }
      employees: {
        Row: EmployeeRow
        Insert: Omit<EmployeeRow, 'id' | 'created_at'>
        Update: Partial<Omit<EmployeeRow, 'id' | 'created_at'>>
      }
      attendance: {
        Row: AttendanceRow
        Insert: Omit<AttendanceRow, 'id' | 'created_at'>
        Update: Partial<Omit<AttendanceRow, 'id' | 'created_at'>>
      }
      payroll_runs: {
        Row: PayrollRunRow
        Insert: Omit<PayrollRunRow, 'id' | 'created_at'>
        Update: Partial<Omit<PayrollRunRow, 'id' | 'created_at'>>
      }
      payroll_items: {
        Row: PayrollItemRow
        Insert: Omit<PayrollItemRow, 'id' | 'created_at'>
        Update: Partial<Omit<PayrollItemRow, 'id' | 'created_at'>>
      }
      settings: {
        Row: SettingsRow
        Insert: Omit<SettingsRow, 'updated_at'>
        Update: Partial<Omit<SettingsRow, 'id'>>
      }
    }
    Views: {
      payroll_summary: { Row: PayrollSummaryRow }
      attendance_detail: { Row: AttendanceDetailRow }
      employees_with_department: { Row: EmployeeWithDepartment }
    }
  }
}
