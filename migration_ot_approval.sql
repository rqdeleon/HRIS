-- ═══════════════════════════════════════════════════════════════
-- OT Approval Migration
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New query)
-- All changes are ADDITIVE — existing data is preserved.
-- ═══════════════════════════════════════════════════════════════

-- ─── 1. Add ot_approved column to attendance ─────────────────
ALTER TABLE attendance
  ADD COLUMN IF NOT EXISTS ot_approved boolean NOT NULL DEFAULT true;

-- ─── 2. Optional: backfill meal-break deduction on existing rows ─
-- The app now deducts 1 hr for meal break on every new/edited record.
-- Uncomment the block below ONLY if you want existing records to be
-- retroactively adjusted (subtracts 1 hr, floors at 0).
--
-- UPDATE attendance
-- SET hours_worked = GREATEST(0, hours_worked - 1)
-- WHERE hours_worked IS NOT NULL AND hours_worked > 0;

-- ─── 3. Recreate attendance_detail view with ot_approved ──────
DROP VIEW IF EXISTS attendance_detail;

CREATE VIEW attendance_detail AS
SELECT
  a.id,
  a.employee_id,
  a.date,
  a.time_in,
  a.time_out,
  a.hours_worked,
  a.shift_id,
  a.is_manual_shift,
  a.tardiness_minutes,
  a.ot_approved,
  a.created_at,
  e.employee_id                    AS employee_code,
  e.name                           AS employee_name,
  e.email                          AS employee_email,
  COALESCE(d.name, e.department)   AS employee_department,
  s.name                           AS shift_name,
  s.start_time                     AS shift_start_time,
  s.end_time                       AS shift_end_time,
  s.is_overnight                   AS shift_is_overnight
FROM attendance a
JOIN  employees   e ON e.id = a.employee_id
LEFT JOIN departments d ON d.id = e.department_id
LEFT JOIN shifts      s ON s.id = a.shift_id;
