'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { BulkRowResult, BulkUploadRow, DepartmentRow, EmployeeRow } from '@/types'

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
      employee_id:        d.employee_id,
      name:               d.name,
      email:              d.email              || null,
      phone_number:       d.phone_number       || null,
      hourly_rate:        d.hourly_rate        ?? 0,
      position:           d.position           || null,
      department_id:      deptId,
      birth_day:          d.birth_day          || null,
      date_hired:         d.date_hired         || null,
      contract_end_date:  d.contract_end_date  || null,
      employment_type:    d.employment_type    || null,
      sss_number:         d.sss_number         || null,
      philhealth_number:  d.philhealth_number  || null,
      pagibig_number:     d.pagibig_number     || null,
      tin_id:             d.tin_id             || null,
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
        case 'name':              patch.name               = d.name; break
        case 'email':             patch.email              = d.email || null; break
        case 'phone_number':      patch.phone_number       = d.phone_number || null; break
        case 'birth_day':         patch.birth_day          = d.birth_day || null; break
        case 'date_hired':        patch.date_hired         = d.date_hired || null; break
        case 'contract_end_date': patch.contract_end_date  = d.contract_end_date || null; break
        case 'employment_type':   patch.employment_type    = d.employment_type || null; break
        case 'position':          patch.position           = d.position || null; break
        case 'hourly_rate':       patch.hourly_rate        = d.hourly_rate; break
        case 'sss_number':        patch.sss_number         = d.sss_number || null; break
        case 'philhealth_number': patch.philhealth_number  = d.philhealth_number || null; break
        case 'pagibig_number':    patch.pagibig_number     = d.pagibig_number || null; break
        case 'tin_id':            patch.tin_id             = d.tin_id || null; break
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

