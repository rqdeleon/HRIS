'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { ParsedAttendanceRecord, ShiftRow } from '@/types'
import { assignShift, computeTardiness } from '@/lib/shifts'
import { computeHoursWorked } from '@/lib/payroll'

// ─── Insert records from CSV upload ─────────────────────────
export async function insertAttendanceRecords(records: ParsedAttendanceRecord[]) {
  const supabase = await createClient()

  const rows = records.map((r) => ({
    employee_id:      r.employee_id,
    date:             r.date,
    time_in:          r.time_in,
    time_out:         r.time_out,
    hours_worked:     r.hours_worked,
    shift_id:         r.shift_id,
    is_manual_shift:  r.is_manual_shift,
    tardiness_minutes: r.tardiness_minutes,
  }))

  const { data, error } = await supabase
    .from('attendance')
    .upsert(rows, {
      onConflict:      'employee_id,date',
      ignoreDuplicates: true,
    })
    .select()

  if (error) return { error: error.message }

  revalidatePath('/attendance')
  revalidatePath('/dashboard')
  return { success: true, inserted: data?.length ?? 0 }
}

// ─── Manual shift override ───────────────────────────────────
const overrideSchema = z.object({
  attendance_id: z.string().uuid(),
  shift_id:      z.string().uuid(),
})

export async function overrideAttendanceShift(
  attendanceId: string,
  shiftId: string,
) {
  const validated = overrideSchema.safeParse({ attendance_id: attendanceId, shift_id: shiftId })
  if (!validated.success) return { error: 'Invalid parameters' }

  const supabase = await createClient()

  // Fetch the attendance record
  const { data: record, error: recErr } = await supabase
    .from('attendance')
    .select('time_in, hours_worked')
    .eq('id', attendanceId)
    .single()

  if (recErr || !record) return { error: 'Attendance record not found' }

  // Fetch the target shift
  const { data: shift, error: shiftErr } = await supabase
    .from('shifts')
    .select('*')
    .eq('id', shiftId)
    .single()

  if (shiftErr || !shift) return { error: 'Shift not found' }

  // Recompute tardiness with the new shift
  const tardiness_minutes = computeTardiness(record.time_in, shift as ShiftRow)

  const { error } = await supabase
    .from('attendance')
    .update({
      shift_id:          shiftId,
      is_manual_shift:   true,
      tardiness_minutes,
    })
    .eq('id', attendanceId)

  if (error) return { error: error.message }

  revalidatePath('/attendance')
  return { success: true, tardiness_minutes }
}

// ─── Remove shift override (revert to auto) ──────────────────
export async function revertShiftOverride(attendanceId: string) {
  if (!attendanceId) return { error: 'Invalid ID' }

  const supabase = await createClient()

  // Fetch attendance + all shifts so we can re-auto-assign
  const { data: record } = await supabase
    .from('attendance')
    .select('time_in, hours_worked')
    .eq('id', attendanceId)
    .single()

  if (!record) return { error: 'Record not found' }

  const { data: shifts } = await supabase.from('shifts').select('*')

  const autoShift  = shifts ? assignShift(record.time_in, shifts as ShiftRow[]) : null
  const tardiness  = autoShift ? computeTardiness(record.time_in, autoShift) : 0

  const { error } = await supabase
    .from('attendance')
    .update({
      shift_id:          autoShift?.id ?? null,
      is_manual_shift:   false,
      tardiness_minutes: tardiness,
    })
    .eq('id', attendanceId)

  if (error) return { error: error.message }

  revalidatePath('/attendance')
  return { success: true }
}

// ─── Edit time_in / time_out manually ───────────────────────
const updateTimeSchema = z.object({
  id:       z.string().uuid(),
  time_in:  z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  time_out: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable(),
})

export async function updateAttendanceTime(
  id: string,
  time_in: string,
  time_out: string | null,
) {
  const validated = updateTimeSchema.safeParse({ id, time_in, time_out })
  if (!validated.success) return { error: 'Invalid time format' }

  const supabase = await createClient()

  // Recompute hours (meal break deducted inside computeHoursWorked)
  const hours_worked = time_out ? computeHoursWorked(time_in, time_out) : null

  // Fetch current shift to recompute tardiness
  const { data: record } = await supabase
    .from('attendance')
    .select('shift_id')
    .eq('id', id)
    .single()

  if (!record) return { error: 'Record not found' }

  let tardiness_minutes = 0
  if (record.shift_id) {
    const { data: shift } = await supabase
      .from('shifts')
      .select('*')
      .eq('id', record.shift_id)
      .single()
    if (shift) {
      tardiness_minutes = computeTardiness(time_in, shift as ShiftRow)
    }
  }

  const { error } = await supabase
    .from('attendance')
    .update({ time_in, time_out, hours_worked, tardiness_minutes })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/attendance')
  return { success: true }
}

// ─── Approve / reject OT for a record ───────────────────────
export async function setOtApproval(id: string, approved: boolean) {
  if (!id) return { error: 'Invalid ID' }

  const supabase = await createClient()

  const { error } = await supabase
    .from('attendance')
    .update({ ot_approved: approved })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/attendance')
  return { success: true }
}

// ─── Delete single record ────────────────────────────────────
export async function deleteAttendanceRecord(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('attendance')
    .delete()
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/attendance')
  return { success: true }
}

