'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { computePayroll } from '@/lib/payroll'
import { EmployeeRow, AttendanceRow } from '@/types'

const payrollRunSchema = z.object({
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

export async function createPayrollRun(formData: FormData) {
  const supabase = await createClient()

  const raw = {
    start_date: formData.get('start_date') as string,
    end_date: formData.get('end_date') as string,
  }

  const validated = payrollRunSchema.safeParse(raw)
  if (!validated.success) {
    return { error: validated.error.message }
  }

  const { start_date, end_date } = validated.data

  if (new Date(end_date) < new Date(start_date)) {
    return { error: 'End date must be after start date' }
  }

  // Fetch settings
  const { data: settings, error: settingsError } = await supabase
    .from('settings')
    .select('*')
    .single()

  if (settingsError || !settings) {
    return { error: 'Could not load system settings' }
  }

  // Fetch all employees
  const { data: employees, error: empError } = await supabase
    .from('employees')
    .select('*')

  if (empError) return { error: empError.message }
  if (!employees || employees.length === 0) {
    return { error: 'No employees found. Please add employees first.' }
  }

  // Fetch attendance within date range
  const { data: attendance, error: attError } = await supabase
    .from('attendance')
    .select('*')
    .gte('date', start_date)
    .lte('date', end_date)

  if (attError) return { error: attError.message }

  if (!attendance || attendance.length === 0) {
    return { error: 'No attendance records found for the selected date range.' }
  }

  // Group attendance by employee
  const attendanceByEmployee: Record<string, AttendanceRow[]> = {}
  for (const record of attendance) {
    if (!attendanceByEmployee[record.employee_id]) {
      attendanceByEmployee[record.employee_id] = []
    }
    attendanceByEmployee[record.employee_id].push(record as AttendanceRow)
  }

  // Only include employees with attendance
  const activeEmployees = (employees as EmployeeRow[]).filter(
    (e) => attendanceByEmployee[e.id]?.length > 0
  )

  if (activeEmployees.length === 0) {
    return { error: 'No employees have attendance records in the selected date range.' }
  }

  // Compute payroll
  const computedItems = computePayroll(activeEmployees, attendanceByEmployee, settings)

  // Create payroll run
  const { data: payrollRun, error: runError } = await supabase
    .from('payroll_runs')
    .insert({ start_date, end_date, status: 'draft' })
    .select()
    .single()

  if (runError || !payrollRun) {
    return { error: runError?.message ?? 'Failed to create payroll run' }
  }

  // Insert payroll items
  const itemsToInsert = computedItems.map((item) => ({
    ...item,
    payroll_run_id: payrollRun.id,
  }))

  const { error: itemsError } = await supabase
    .from('payroll_items')
    .insert(itemsToInsert)

  if (itemsError) {
    // Rollback run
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
      status: 'approved',
      approved_by: user?.email ?? 'admin',
      approved_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('status', 'draft') // Can only approve drafts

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
    .eq('status', 'draft') // Can only delete drafts

  if (error) return { error: error.message }

  revalidatePath('/payroll')
  return { success: true }
}
