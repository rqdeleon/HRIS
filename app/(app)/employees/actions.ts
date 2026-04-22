'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { BulkRowResult, BulkUploadRow, DepartmentRow, EmployeeRow } from '@/types'

const employeeSchema = z.object({
  employee_id:       z.string().min(1, 'Employee ID is required'),
  name:              z.string().min(2, 'Name must be at least 2 characters'),
  email:             z.email('Invalid email address'),
  phone_number:      z.string().optional().nullable(),
  hourly_rate:       z.coerce.number().min(0, 'Hourly rate must be positive'),
  position:          z.string().optional(),
  department_id:     z.string().uuid('Invalid department').optional().or(z.literal('')),
  birth_day:         z.string().optional(),
  sss_number:        z.string().optional(),
  philhealth_number: z.string().optional(),
  pagibig_number:    z.string().optional(),
  tin_id:            z.string().optional(),
})

type EmployeePayload = {
  employee_id:       string
  name:              string
  email:             string | null
  phone_number:      string | null
  hourly_rate:       number
  position:          string | null
  department_id:     string | null
  birth_day:         string | null
  sss_number:        string | null
  philhealth_number: string | null
  pagibig_number:    string | null
  tin_id:            string | null
}

function extractFromForm(formData: FormData) {
  return {
    employee_id:       (formData.get('employee_id')       as string)?.trim(),
    name:              formData.get('name')               as string,
    email:             formData.get('email')              as string || null,
    phone_number:      (formData.get('phone_number')      as string)?.trim() || null,
    hourly_rate:       formData.get('hourly_rate')        as string,
    position:          formData.get('position')           as string,
    department_id:     formData.get('department_id')      as string,
    birth_day:         formData.get('birth_day')          as string,
    sss_number:        (formData.get('sss_number')        as string)?.trim(),
    philhealth_number: (formData.get('philhealth_number') as string)?.trim(),
    pagibig_number:    (formData.get('pagibig_number')    as string)?.trim(),
    tin_id:            (formData.get('tin_id')            as string)?.trim(),
  }
}


function buildPayload(data: z.infer<typeof employeeSchema>): EmployeePayload {
  return {
    employee_id:       data.employee_id,
    name:              data.name,
    email:             data.email             || null,
    phone_number:      data.phone_number      || null,
    hourly_rate:       data.hourly_rate,
    position:          data.position         || null,
    department_id:     data.department_id    || null,
    birth_day:         data.birth_day        || null,
    sss_number:        data.sss_number       || null,
    philhealth_number: data.philhealth_number || null,
    pagibig_number:    data.pagibig_number   || null,
    tin_id:            data.tin_id           || null,
  }
}

// ─── Single Employee CRUD ─────────────────────────────────────────────────────
export async function createEmployee(formData: FormData) {
  const supabase = await createClient()

  const validated = employeeSchema.safeParse(extractFromForm(formData))
  if (!validated.success) {
    return { error: validated.error.message }
  }

  const payload = buildPayload(validated.data)

  const { error } = await supabase
    .from('employees')
    .insert(payload)

  if (error) {
    if (error.code === '23505') {
      if (error.message.includes('employee_id'))
        return { error: 'Employee ID already exists. Please use a unique ID.' }
      return { error: 'An employee with this email already exists.' }
    }
    return { error: error.message }
  }

  revalidatePath('/employees')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function updateEmployee(id: string, formData: FormData) {
  const supabase = await createClient()


 const validated = employeeSchema.safeParse(extractFromForm(formData))
  if (!validated.success) return { error: validated.error.message }

  const payload = buildPayload(validated.data)

  const { error } = await supabase
    .from('employees')
    .update(payload)
    .eq('id', id)

  if (error) {
    if (error.code === '23505') {
      if (error.message.includes('employee_id'))
        return { error: 'Employee ID already taken by another employee.' }
      return { error: 'Email is already used by another employee.' }
    }
    return { error: error.message }
  }

  revalidatePath('/employees')
  revalidatePath(`/employees/${id}`)
  return { success: true }
}

export async function deleteEmployee(id: string) {
  const supabase = await createClient()

  const { error } = await supabase.from('employees').delete().eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/employees')
  revalidatePath('/dashboard')
  return { success: true }
}

// ── Department CRUD ───────────────────────────────────────────
export async function getDepartments() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('departments')
    .select('*')
    .order('name')
  return { data: data ?? [], error }
}

// ─── Bulk Sync ────────────────────────────────────────────────────────────────

export type ApplyChangesInput = {
  toInsert: BulkRowResult[]    // changeType === 'new'
  toUpdate: BulkRowResult[]    // changeType === 'updated'
  toDelete: BulkRowResult[]    // changeType === 'deleted' AND user confirmed
  departments: DepartmentRow[]
}

export type ApplyChangesResult = {
  inserted: number
  updated: number
  deleted: number
  errors: string[]
}

/**
 * Applies bulk changes to the database.
 * - Only updates the specific fields that changed (no blind overwrites).
 * - Deletes are only processed when explicitly passed in toDelete.
 */
export async function applyBulkChanges(input: ApplyChangesInput): Promise<ApplyChangesResult> {
  const supabase = await createClient()

  const deptMap: Record<string, string> = {}
  for (const d of input.departments) {
    deptMap[d.name.toLowerCase()] = d.id
  }

  const result: ApplyChangesResult = { inserted: 0, updated: 0, deleted: 0, errors: [] }

  // ── INSERT new employees ──
  for (const row of input.toInsert) {
    const d = row.data
    const deptId = d.department ? (deptMap[d.department.toLowerCase()] ?? null) : null

    const payload = {
      employee_id:       d.employee_id,
      name:              d.name,
      email:             d.email             || null,
      phone_number:      d.phone_number      || null,
      hourly_rate:       d.hourly_rate       ?? 0,
      position:          d.position          || null,
      department_id:     deptId,
      birth_day:         d.birth_day         || null,
      sss_number:        d.sss_number        || null,
      philhealth_number: d.philhealth_number || null,
      pagibig_number:    d.pagibig_number    || null,
      tin_id:            d.tin_id            || null,
    }

    const { error } = await supabase.from('employees').insert(payload)
    if (error) {
      result.errors.push(`Insert ${d.employee_id}: ${error.message}`)
    } else {
      result.inserted++
    }
  }

  // ── UPDATE only changed fields ──
  for (const row of input.toUpdate) {
    if (!row.existingId || !row.changedFields?.length) continue

    const d = row.data
    const patch: Partial<Record<string, unknown>> = {}

    for (const field of row.changedFields) {
      switch (field) {
        case 'name':             patch.name              = d.name; break
        case 'email':            patch.email             = d.email || null; break
        case 'phone_number':     patch.phone_number      = d.phone_number || null; break
        case 'birth_day':        patch.birth_day         = d.birth_day || null; break
        case 'position':         patch.position          = d.position || null; break
        case 'hourly_rate':      patch.hourly_rate       = d.hourly_rate; break
        case 'sss_number':       patch.sss_number        = d.sss_number || null; break
        case 'philhealth_number':patch.philhealth_number = d.philhealth_number || null; break
        case 'pagibig_number':   patch.pagibig_number    = d.pagibig_number || null; break
        case 'tin_id':           patch.tin_id            = d.tin_id || null; break
        case 'department': {
          const deptId = d.department
            ? (deptMap[d.department.toLowerCase()] ?? null)
            : null
          patch.department_id = deptId
          break
        }
      }
    }

    if (Object.keys(patch).length === 0) continue

    const { error } = await supabase
      .from('employees')
      .update(patch)
      .eq('id', row.existingId)

    if (error) {
      result.errors.push(`Update ${d.employee_id}: ${error.message}`)
    } else {
      result.updated++
    }
  }

  // ── DELETE (only when user explicitly requests) ──
  for (const row of input.toDelete) {
    if (!row.existingId) continue

    const { error } = await supabase
      .from('employees')
      .delete()
      .eq('id', row.existingId)

    if (error) {
      result.errors.push(`Delete ${row.data.employee_id}: ${error.message}`)
    } else {
      result.deleted++
    }
  }

  revalidatePath('/employees')
  revalidatePath('/dashboard')

  return result
}

// ─── Export: get employees filtered by department ─────────────────────────────

export async function getEmployeesForExport(departmentId?: string) {
  const supabase = await createClient()

  let query = supabase
    .from('employees')
    .select('*, departments(id, name)')
    .order('name', { ascending: true })

  if (departmentId && departmentId !== 'all') {
    query = query.eq('department_id', departmentId)
  }

  const { data, error } = await query
  return { data: data ?? [], error }
}
