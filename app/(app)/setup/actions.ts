'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

// ─── Settings ────────────────────────────────────────────────
const bracketArraySchema = z.string().transform((s, ctx) => {
  try { return JSON.parse(s) }
  catch { ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid JSON' }); return z.NEVER }
})

const dateArraySchema = z.string().transform((s, ctx) => {
  try {
    const arr = JSON.parse(s)
    if (!Array.isArray(arr)) throw new Error()
    return arr as string[]
  } catch {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid holidays JSON' })
    return z.NEVER
  }
})

const payrollSettingsSchema = z.object({
  default_hourly_rate:          z.coerce.number().min(0),
  overtime_multiplier:          z.coerce.number().min(1),
  enable_overtime:              z.coerce.boolean(),
  regular_hours_per_day:        z.coerce.number().min(1).max(24),
  minimum_hours_per_day:        z.coerce.number().min(0).max(24),
  payroll_frequency:            z.enum(['weekly', 'bi-weekly', 'semi-monthly', 'monthly']),
  payroll_period_days:          z.coerce.number().min(1).max(31),
  enable_sunday_differential:   z.coerce.boolean(),
  sunday_differential_rate:     z.coerce.number().min(1),
  enable_holiday_differential:  z.coerce.boolean(),
  holiday_differential_rate:    z.coerce.number().min(1),
  holidays:                     dateArraySchema,
})

const deductionSettingsSchema = z.object({
  philhealth_employee_rate:   z.coerce.number().min(0).max(1),
  pagibig_employee_rate:      z.coerce.number().min(0).max(1),
  pagibig_max_monthly:        z.coerce.number().min(0),
  deduction_period_divisor:   z.coerce.number().int().min(1).max(12),
  sss_brackets:               bracketArraySchema,
  tax_brackets:               bracketArraySchema,
})

export async function updatePayrollSettings(formData: FormData) {
  const supabase = await createClient()

  const raw = {
    default_hourly_rate:         formData.get('default_hourly_rate'),
    overtime_multiplier:         formData.get('overtime_multiplier'),
    enable_overtime:             formData.get('enable_overtime') === 'true',
    regular_hours_per_day:       formData.get('regular_hours_per_day'),
    minimum_hours_per_day:       formData.get('minimum_hours_per_day'),
    payroll_frequency:           formData.get('payroll_frequency'),
    payroll_period_days:         formData.get('payroll_period_days'),
    enable_sunday_differential:  formData.get('enable_sunday_differential') === 'true',
    sunday_differential_rate:    formData.get('sunday_differential_rate'),
    enable_holiday_differential: formData.get('enable_holiday_differential') === 'true',
    holiday_differential_rate:   formData.get('holiday_differential_rate'),
    holidays:                    formData.get('holidays') || '[]',
  }

  const validated = payrollSettingsSchema.safeParse(raw)
  if (!validated.success) return { error: validated.error.issues[0]?.message ?? 'Validation error' }

  const { error } = await supabase
    .from('settings')
    .upsert({ id: 1, ...validated.data, updated_at: new Date().toISOString() })

  if (error) return { error: error.message }

  revalidatePath('/setup')
  return { success: true }
}

export async function updateDeductionSettings(formData: FormData) {
  const supabase = await createClient()

  const raw = {
    philhealth_employee_rate:   formData.get('philhealth_employee_rate'),
    pagibig_employee_rate:      formData.get('pagibig_employee_rate'),
    pagibig_max_monthly:        formData.get('pagibig_max_monthly'),
    deduction_period_divisor:   formData.get('deduction_period_divisor'),
    sss_brackets:               formData.get('sss_brackets') || '[]',
    tax_brackets:               formData.get('tax_brackets') || '[]',
  }

  const validated = deductionSettingsSchema.safeParse(raw)
  if (!validated.success) return { error: validated.error.issues[0]?.message ?? 'Validation error' }

  const { error } = await supabase
    .from('settings')
    .upsert({ id: 1, ...validated.data, updated_at: new Date().toISOString() })

  if (error) return { error: error.message }

  revalidatePath('/setup')
  return { success: true }
}

// ─── Company Info ────────────────────────────────────────────
const companySchema = z.object({
  company_name:    z.string().min(1, 'Company name is required').max(200),
  company_email:   z.string().email('Invalid email').or(z.literal('')),
  company_address: z.string().max(500).optional(),
})

export async function updateCompanyInfo(formData: FormData) {
  const supabase = await createClient()

  const raw = {
    company_name:    formData.get('company_name')    as string,
    company_email:   formData.get('company_email')   as string,
    company_address: formData.get('company_address') as string,
  }

  const validated = companySchema.safeParse(raw)
  if (!validated.success) return { error: validated.error.message }

  const { error } = await supabase
    .from('settings')
    .upsert({
      id: 1,
      company_name:    validated.data.company_name,
      company_email:   validated.data.company_email   || null,
      company_address: validated.data.company_address || null,
      updated_at: new Date().toISOString(),
    })

  if (error) return { error: error.message }

  revalidatePath('/setup')
  return { success: true }
}

// ─── Shifts ──────────────────────────────────────────────────
const shiftSchema = z.object({
  name:         z.string().min(1, 'Shift name is required').max(60),
  start_time:   z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  end_time:     z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  is_overnight: z.coerce.boolean(),
})

function toHHMMSS(hhmm: string) {
  return hhmm.length === 5 ? `${hhmm}:00` : hhmm
}

export async function createShift(formData: FormData) {
  const supabase = await createClient()

  const validated = shiftSchema.safeParse({
    name:         formData.get('name')         as string,
    start_time:   formData.get('start_time')   as string,
    end_time:     formData.get('end_time')     as string,
    is_overnight: formData.get('is_overnight') === 'true',
  })
  if (!validated.success) return { error: validated.error.message }

  const { error } = await supabase.from('shifts').insert({
    ...validated.data,
    start_time: toHHMMSS(validated.data.start_time),
    end_time:   toHHMMSS(validated.data.end_time),
  })

  if (error) return { error: error.message }

  revalidatePath('/setup')
  revalidatePath('/attendance')
  return { success: true }
}

export async function updateShift(id: string, formData: FormData) {
  const supabase = await createClient()

  const validated = shiftSchema.safeParse({
    name:         formData.get('name')         as string,
    start_time:   formData.get('start_time')   as string,
    end_time:     formData.get('end_time')     as string,
    is_overnight: formData.get('is_overnight') === 'true',
  })
  if (!validated.success) return { error: validated.error.message }

  const { error } = await supabase
    .from('shifts')
    .update({
      ...validated.data,
      start_time: toHHMMSS(validated.data.start_time),
      end_time:   toHHMMSS(validated.data.end_time),
    })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/setup')
  revalidatePath('/attendance')
  return { success: true }
}

export async function deleteShift(id: string) {
  const supabase = await createClient()

  await supabase
    .from('attendance')
    .update({ shift_id: null, is_manual_shift: false })
    .eq('shift_id', id)

  const { error } = await supabase.from('shifts').delete().eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/setup')
  revalidatePath('/attendance')
  return { success: true }
}

// ─── Departments ─────────────────────────────────────────────
export async function createDepartment(formData: FormData) {
  const supabase = await createClient()

  const name = (formData.get('name') as string)?.trim()
  if (!name || name.length < 2) return { error: 'Department name must be at least 2 characters.' }

  const { data, error } = await supabase
    .from('departments')
    .insert({ name })
    .select()
    .single()

  if (error) {
    if (error.code === '23505') return { error: `Department "${name}" already exists.` }
    return { error: error.message }
  }

  revalidatePath('/setup')
  revalidatePath('/employees')
  return { success: true, department: data }
}

export async function updateDepartment(id: string, formData: FormData) {
  const supabase = await createClient()

  const name = (formData.get('name') as string)?.trim()
  if (!name || name.length < 2) return { error: 'Department name must be at least 2 characters.' }

  const { error } = await supabase
    .from('departments')
    .update({ name })
    .eq('id', id)

  if (error) {
    if (error.code === '23505') return { error: `Department "${name}" already exists.` }
    return { error: error.message }
  }

  revalidatePath('/setup')
  revalidatePath('/employees')
  return { success: true }
}

export async function deleteDepartment(id: string) {
  const supabase = await createClient()

  // Unlink employees before deleting
  await supabase
    .from('employees')
    .update({ department_id: null })
    .eq('department_id', id)

  const { error } = await supabase.from('departments').delete().eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/setup')
  revalidatePath('/employees')
  return { success: true }
}
