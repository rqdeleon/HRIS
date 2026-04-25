-- ═══════════════════════════════════════════════════════════════
-- Work Differential Migration (Sunday & Holiday Pay)
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New query)
-- All changes are ADDITIVE — existing data is preserved.
-- ═══════════════════════════════════════════════════════════════

-- ─── 1. New columns on settings ─────────────────────────────
ALTER TABLE settings
  ADD COLUMN IF NOT EXISTS enable_sunday_differential  boolean      NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sunday_differential_rate    numeric(5,4) NOT NULL DEFAULT 1.3000,
  ADD COLUMN IF NOT EXISTS enable_holiday_differential boolean      NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS holiday_differential_rate   numeric(5,4) NOT NULL DEFAULT 2.0000,
  ADD COLUMN IF NOT EXISTS holidays                    jsonb        NOT NULL DEFAULT '[]';

-- ─── 2. New columns on payroll_items ────────────────────────
ALTER TABLE payroll_items
  ADD COLUMN IF NOT EXISTS sunday_hours  numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sunday_pay    numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS holiday_hours numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS holiday_pay   numeric(10,2) NOT NULL DEFAULT 0;

-- ─── 3. Recreate payroll_summary view (adds new columns) ────
DROP VIEW IF EXISTS payroll_summary;

CREATE VIEW payroll_summary AS
SELECT
  pi.id,
  pi.payroll_run_id,
  pi.employee_id,
  pi.regular_hours,
  pi.overtime_hours,
  pi.sunday_hours,
  pi.sunday_pay,
  pi.holiday_hours,
  pi.holiday_pay,
  pi.regular_pay,
  pi.overtime_pay,
  pi.gross_pay,
  pi.philhealth_ee,
  pi.sss_ee,
  pi.pagibig_ee,
  pi.withholding_tax,
  pi.total_mandatory_deductions,
  pi.manual_deductions,
  pi.total_deductions,
  pi.net_pay,
  pi.total_pay,
  pi.created_at,
  e.id            AS employee_uuid,
  e.employee_id   AS employee_code,
  e.name          AS employee_name,
  e.email         AS employee_email,
  e.department_id AS employee_department_id,
  COALESCE(d.name, e.department) AS employee_department,
  e.hourly_rate,
  pr.start_date,
  pr.end_date,
  pr.status       AS payroll_status
FROM payroll_items pi
JOIN employees    e  ON e.id  = pi.employee_id
JOIN payroll_runs pr ON pr.id = pi.payroll_run_id
LEFT JOIN departments d ON d.id = e.department_id;
