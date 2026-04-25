'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { computePayroll } from '@/lib/payroll'
import { AttendanceRow, EmployeeRow, ManualDeductionEntry, RecurringDeduction } from '@/types'

const payrollRunSchema = z.object({
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

export async function createPayrollRun(formData: FormData) {
  const supabase = await createClient()

  const raw = {
    start_date: formData.get('start_date') as string,
    end_date:   formData.get('end_date')   as string,
  }

  const validated = payrollRunSchema.safeParse(raw)
  if (!validated.success) return { error: validated.error.message }

  const { start_date, end_date } = validated.data

  if (new Date(end_date) < new Date(start_date)) {
    return { error: 'End date must be after start date' }
  }

  const { data: settings, error: settingsError } = await supabase
    .from('settings')
    .select('*')
    .single()

  if (settingsError || !settings) return { error: 'Could not load system settings' }

  const { data: employees, error: empError } = await supabase
    .from('employees')
    .select('*')

  if (empError) return { error: empError.message }
  if (!employees || employees.length === 0) {
    return { error: 'No employees found. Please add employees first.' }
  }

  const { data: attendance, error: attError } = await supabase
    .from('attendance')
    .select('*')
    .gte('date', start_date)
    .lte('date', end_date)

  if (attError) return { error: attError.message }
  if (!attendance || attendance.length === 0) {
    return { error: 'No attendance records found for the selected date range.' }
  }

  const attendanceByEmployee: Record<string, AttendanceRow[]> = {}
  for (const record of attendance) {
    if (!attendanceByEmployee[record.employee_id]) {
      attendanceByEmployee[record.employee_id] = []
    }
    attendanceByEmployee[record.employee_id].push(record as AttendanceRow)
  }

  const activeEmployees = (employees as EmployeeRow[]).filter(
    (e) => attendanceByEmployee[e.id]?.length > 0
  )

  if (activeEmployees.length === 0) {
    return { error: 'No employees have attendance records in the selected date range.' }
  }

  const computedItems = computePayroll(activeEmployees, attendanceByEmployee, settings)

  const { data: payrollRun, error: runError } = await supabase
    .from('payroll_runs')
    .insert({ start_date, end_date, status: 'draft' })
    .select()
    .single()

  if (runError || !payrollRun) {
    return { error: runError?.message ?? 'Failed to create payroll run' }
  }

  const itemsToInsert = computedItems.map((item) => ({
    payroll_run_id:             payrollRun.id,
    employee_id:                item.employee_id,
    regular_hours:              item.regular_hours,
    overtime_hours:             item.overtime_hours,
    sunday_hours:               item.sunday_hours,
    sunday_pay:                 item.sunday_pay,
    holiday_hours:              item.holiday_hours,
    holiday_pay:                item.holiday_pay,
    regular_pay:                item.regular_pay,
    overtime_pay:               item.overtime_pay,
    gross_pay:                  item.gross_pay,
    philhealth_ee:              item.philhealth_ee,
    sss_ee:                     item.sss_ee,
    pagibig_ee:                 item.pagibig_ee,
    withholding_tax:            item.withholding_tax,
    total_mandatory_deductions: item.total_mandatory_deductions,
    manual_deductions:          0,
    total_deductions:           item.total_deductions,
    net_pay:                    item.net_pay,
    total_pay:                  item.net_pay,
  }))

  const { error: itemsError } = await supabase
    .from('payroll_items')
    .insert(itemsToInsert)

  if (itemsError) {
    await supabase.from('payroll_runs').delete().eq('id', payrollRun.id)
    return { error: itemsError.message }
  }

  revalidatePath('/payroll')
  revalidatePath('/dashboard')
  return { success: true, payrollRunId: payrollRun.id }
}

export async function approvePayrollRun(id: string) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  const { error } = await supabase
    .from('payroll_runs')
    .update({
      status:      'approved',
      approved_by: user?.email ?? 'admin',
      approved_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('status', 'draft')

  if (error) return { error: error.message }

  revalidatePath('/payroll')
  revalidatePath(`/payroll/${id}`)
  return { success: true }
}

export async function deletePayrollRun(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('payroll_runs')
    .delete()
    .eq('id', id)
    .eq('status', 'draft')

  if (error) return { error: error.message }

  revalidatePath('/payroll')
  return { success: true }
}

// ─── Manual deductions ────────────────────────────────────────

const manualDeductionSchema = z.object({
  label:  z.string().min(1).max(100),
  amount: z.number().positive(),
})

export async function addManualDeduction(
  payrollRunId: string,
  employeeId: string,
  deduction: ManualDeductionEntry
): Promise<{ success?: boolean; error?: string }> {
  const supabase = await createClient()

  const validated = manualDeductionSchema.safeParse(deduction)
  if (!validated.success) return { error: 'Invalid deduction data' }

  const { data: run } = await supabase
    .from('payroll_runs')
    .select('status')
    .eq('id', payrollRunId)
    .single()

  if (!run) return { error: 'Payroll run not found' }
  if (run.status !== 'draft') return { error: 'Cannot modify an approved payroll run' }

  const { data: item } = await supabase
    .from('payroll_items')
    .select('id, gross_pay, total_mandatory_deductions, manual_deductions')
    .eq('payroll_run_id', payrollRunId)
    .eq('employee_id', employeeId)
    .single()

  if (!item) return { error: 'Payroll item not found for this employee' }

  const newManual       = Math.round((item.manual_deductions + validated.data.amount) * 100) / 100
  const newTotalDed     = Math.round((item.total_mandatory_deductions + newManual) * 100) / 100
  const newNetPay       = Math.round(Math.max(0, item.gross_pay - newTotalDed) * 100) / 100

  const { error } = await supabase
    .from('payroll_items')
    .update({
      manual_deductions: newManual,
      total_deductions:  newTotalDed,
      net_pay:           newNetPay,
      total_pay:         newNetPay,
    })
    .eq('id', item.id)

  if (error) return { error: error.message }

  revalidatePath('/payroll')
  revalidatePath(`/payroll/${payrollRunId}`)
  return { success: true }
}

// ─── Recurring deductions ─────────────────────────────────────

const recurringSchema = z.object({
  label:  z.string().min(1).max(100),
  amount: z.number().positive(),
})

export async function saveRecurringDeduction(
  employeeId: string,
  deduction: { label: string; amount: number }
): Promise<{ success?: boolean; error?: string; id?: string }> {
  const supabase = await createClient()

  const validated = recurringSchema.safeParse(deduction)
  if (!validated.success) return { error: 'Invalid deduction data' }

  const { data, error } = await supabase
    .from('employee_recurring_deductions')
    .insert({ employee_id: employeeId, ...validated.data })
    .select('id')
    .single()

  if (error) return { error: error.message }

  revalidatePath('/payroll')
  return { success: true, id: data.id }
}

export async function getRecurringDeductions(
  employeeId: string
): Promise<{ data?: RecurringDeduction[]; error?: string }> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('employee_recurring_deductions')
    .select('*')
    .eq('employee_id', employeeId)
    .eq('is_active', true)
    .order('created_at')

  if (error) return { error: error.message }
  return { data: data as RecurringDeduction[] }
}

export async function deleteRecurringDeduction(
  id: string
): Promise<{ success?: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('employee_recurring_deductions')
    .update({ is_active: false })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/payroll')
  return { success: true }
}

export async function applyRecurringDeductionsToRun(
  payrollRunId: string
): Promise<{ success?: boolean; error?: string; applied?: number }> {
  const supabase = await createClient()

  const { data: run } = await supabase
    .from('payroll_runs')
    .select('status')
    .eq('id', payrollRunId)
    .single()

  if (!run) return { error: 'Payroll run not found' }
  if (run.status !== 'draft') return { error: 'Cannot modify an approved payroll run' }

  const { data: items } = await supabase
    .from('payroll_items')
    .select('id, employee_id, gross_pay, total_mandatory_deductions, manual_deductions')
    .eq('payroll_run_id', payrollRunId)

  if (!items || items.length === 0) return { success: true, applied: 0 }

  const employeeIds = items.map((i) => i.employee_id)

  const { data: recurringRows } = await supabase
    .from('employee_recurring_deductions')
    .select('employee_id, amount')
    .in('employee_id', employeeIds)
    .eq('is_active', true)

  const sumByEmployee: Record<string, number> = {}
  for (const row of recurringRows ?? []) {
    sumByEmployee[row.employee_id] = (sumByEmployee[row.employee_id] ?? 0) + row.amount
  }

  let applied = 0
  for (const item of items) {
    const extra = sumByEmployee[item.employee_id] ?? 0
    if (extra === 0) continue

    const newManual   = Math.round((item.manual_deductions + extra) * 100) / 100
    const newTotalDed = Math.round((item.total_mandatory_deductions + newManual) * 100) / 100
    const newNetPay   = Math.round(Math.max(0, item.gross_pay - newTotalDed) * 100) / 100

    await supabase
      .from('payroll_items')
      .update({
        manual_deductions: newManual,
        total_deductions:  newTotalDed,
        net_pay:           newNetPay,
        total_pay:         newNetPay,
      })
      .eq('id', item.id)

    applied++
  }

  revalidatePath('/payroll')
  revalidatePath(`/payroll/${payrollRunId}`)
  return { success: true, applied }
}
