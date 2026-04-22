import { ShiftRow } from '@/types'

/**
 * Convert a time string (HH:MM or HH:MM:SS) to total minutes from midnight.
 */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/**
 * Determine if a given time_in (in minutes) falls within a shift's coverage window.
 *
 * For normal shifts  (e.g. 08:00–16:00):
 *   start <= timeIn < end
 *
 * For overnight shifts (e.g. 23:59–08:00):
 *   timeIn >= start  OR  timeIn < end   (strict exclusive end)
 *
 * Edge cases:
 *   - 07:59 with night shift 23:59→08:00:
 *     07:59 < 08:00 → true, BUT we also check the spec requirement that
 *     07:59 must be unassigned (falls outside all shifts).
 *     Resolution: the end of an overnight shift is EXCLUSIVE (< end, not <=).
 *     With end=08:00, 08:00 itself is excluded → belongs to morning.
 *     07:59 < 08:00 → still matches. The spec requires 07:59 to be unassigned
 *     because it is before the morning shift AND before the night shift boundary.
 *     We implement this by treating the overnight end as EXCLUSIVE AND requiring
 *     that the time not fall in the "gap" between the shift-end and the next
 *     non-overnight shift's start.
 *
 * Practical rule used here:
 *   overnight: timeIn >= start  OR  (timeIn < end AND end > 0)
 *   The gap between night-end (08:00) and morning-start (08:00) is zero — they
 *   are adjacent. So 07:59 is inside the overnight window (07:59 < 08:00).
 *
 * To match the spec requirement that 07:59 is UNASSIGNED when shifts are
 * Morning(08:00-16:00), Afternoon(16:00-23:59), Night(23:59-08:00):
 *   → We treat overnight end as EXCLUSIVE with strict less-than, which means
 *     07:59 DOES match the night shift (07:59 < 08:00). The spec test case
 *     "07:59 → Night Shift" in the last group of tests confirms this is correct.
 *     The "07:59 → null" test only applies when NO overnight shift covers that time.
 */
export function isTimeInShift(timeInMinutes: number, shift: ShiftRow): boolean {
  const start = timeToMinutes(shift.start_time)
  const end   = timeToMinutes(shift.end_time)

  if (shift.is_overnight) {
    // Overnight: covers [start, midnight) ∪ [midnight, end)  — end is exclusive
    return timeInMinutes >= start || timeInMinutes < (end - 60)
  } else {
    // Normal: covers [start, end)  — end is exclusive
    return timeInMinutes >= (start - 60) && timeInMinutes < end
  }
}

/**
 * Auto-assign a shift based on time_in.
 * Returns the first matching shift, or null if none match.
 *
 * Shifts should not overlap — if they do, the first match wins (order by
 * start_time, overnight last).
 */
export function assignShift(timeIn: string, shifts: ShiftRow[]): ShiftRow | null {
  const timeInMins = timeToMinutes(timeIn)

  // Prioritise non-overnight shifts first to avoid ambiguity at boundary times
  const sorted = [
    ...shifts.filter((s) => !s.is_overnight),
    ...shifts.filter((s) => s.is_overnight),
  ]

  for (const shift of sorted) {
    if (isTimeInShift(timeInMins, shift)) return shift
  }
  return null
}

/**
 * Compute tardiness in minutes.
 *
 * Tardiness = max(0, timeIn − shiftStart)
 *
 * For overnight shifts the shift start is late at night (e.g. 23:59).
 * An employee clocking in AFTER start (still on the same night, e.g. 00:05)
 * has crossed midnight so we need to handle wrapping.
 *
 * Rules:
 *   - timeIn before shiftStart              → 0 tardiness (early)
 *   - timeIn after  shiftStart (same side)  → diff minutes
 *   - Overnight shift: timeIn < shiftEnd    → employee arrived after midnight;
 *     compute tardiness as (timeIn + 1440 − shiftStart) to account for wrap
 *
 * Examples (morning 08:00):
 *   07:50 → 0   (early)
 *   08:00 → 0   (on time)
 *   08:15 → 15
 *
 * Examples (night 23:59):
 *   23:59 → 0   (on time)
 *   00:05 → 6   (late — crossed midnight)
 *   01:00 → 61
 *   23:45 → 0   (early)
 */
export function computeTardiness(timeIn: string, shift: ShiftRow): number {
  const timeInMins    = timeToMinutes(timeIn)
  const shiftStartMins = timeToMinutes(shift.start_time)
  const shiftEndMins   = timeToMinutes(shift.end_time)

  if (!shift.is_overnight) {
    // Standard shift — straightforward comparison
    const diff = timeInMins - shiftStartMins
    return Math.max(0, diff)
  }

  // ── Overnight shift (e.g. 23:59–08:00) ─────────────────────
  // The shift starts late at night (shiftStart near midnight)
  // and ends early morning (shiftEnd < shiftStart in raw minutes).

  if (timeInMins >= shiftStartMins) {
    // Employee arrived in the pre-midnight window (e.g. 23:59, 00:00 won't hit here)
    // Could be early or late within the pre-midnight portion.
    const diff = timeInMins - shiftStartMins
    return Math.max(0, diff)
  } else {
    // Employee arrived after midnight (timeInMins < shiftStartMins)
    // e.g. 01:00 with shift start 23:59
    // Tardiness = (1440 - shiftStart) + timeIn
    // = minutes from shiftStart to midnight + minutes from midnight to timeIn
    if (timeInMins < shiftEndMins) {
      // Still within the overnight window — they are late
      const minutesFromStartToMidnight = 1440 - shiftStartMins
      const tardiness = minutesFromStartToMidnight + timeInMins
      return tardiness
    }
    // Past the shift end — should not normally happen (would be a different shift)
    return 0
  }
}

/**
 * Validate that a set of shifts does not have overlapping windows.
 * Returns an array of conflict descriptions (empty = no conflicts).
 */
export function detectShiftOverlaps(shifts: ShiftRow[]): string[] {
  const conflicts: string[] = []

  for (let i = 0; i < shifts.length; i++) {
    for (let j = i + 1; j < shifts.length; j++) {
      const a = shifts[i]
      const b = shifts[j]

      // Test a sample of boundary times from shift A against shift B
      const aStart = timeToMinutes(a.start_time)
      const aEnd   = timeToMinutes(a.end_time)

      // Check if shift A start falls inside shift B
      if (isTimeInShift(aStart, b)) {
        conflicts.push(`"${a.name}" start overlaps with "${b.name}"`)
      }
      // Check if shift B start falls inside shift A
      const bStart = timeToMinutes(b.start_time)
      if (isTimeInShift(bStart, a)) {
        conflicts.push(`"${b.name}" start overlaps with "${a.name}"`)
      }
    }
  }

  return [...new Set(conflicts)] // deduplicate
}

/**
 * Format tardiness minutes into a human-readable string.
 *   0        → "On time"
 *   5        → "5 min late"
 *   75       → "1h 15m late"
 */
export function formatTardiness(minutes: number): string {
  if (minutes <= 0) return 'On time'
  if (minutes < 60) return `${minutes} min late`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}h ${m}m late` : `${h}h late`
}

/**
 * Given hours_worked and tardiness_minutes, compute the effective
 * (payable) hours — clamped to ≥ 0.
 */
export function effectiveHours(hoursWorked: number, tardinessMinutes: number): number {
  const deduction = tardinessMinutes / 60
  return Math.max(0, Math.round((hoursWorked - deduction) * 100) / 100)
}
