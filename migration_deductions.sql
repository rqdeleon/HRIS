-- ═══════════════════════════════════════════════════════════════
-- Payroll Deductions Migration
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New query)
-- All changes are ADDITIVE — existing data is preserved.
-- ═══════════════════════════════════════════════════════════════

-- ─── 1. New columns on payroll_items ────────────────────────
ALTER TABLE payroll_items
  ADD COLUMN IF NOT EXISTS gross_pay                  numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS philhealth_ee              numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sss_ee                     numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pagibig_ee                 numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS withholding_tax            numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_mandatory_deductions numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS manual_deductions          numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_deductions           numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_pay                    numeric(10,2) NOT NULL DEFAULT 0;

-- Backfill existing rows: gross_pay and net_pay = total_pay
UPDATE payroll_items SET gross_pay = total_pay, net_pay = total_pay WHERE gross_pay = 0;

-- ─── 2. New columns on settings ─────────────────────────────
ALTER TABLE settings
  ADD COLUMN IF NOT EXISTS philhealth_employee_rate numeric(5,4) NOT NULL DEFAULT 0.0200,
  ADD COLUMN IF NOT EXISTS sss_brackets             jsonb        NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS pagibig_employee_rate    numeric(5,4) NOT NULL DEFAULT 0.0200,
  ADD COLUMN IF NOT EXISTS pagibig_max_monthly      numeric(10,2) NOT NULL DEFAULT 100.00,
  ADD COLUMN IF NOT EXISTS tax_brackets             jsonb        NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS deduction_period_divisor integer      NOT NULL DEFAULT 2;

-- Seed default TRAIN Law 2024 tax brackets (monthly) and 2024 SSS table
UPDATE settings SET
  tax_brackets = '[
    {"min": 0,      "max": 20833,  "base_tax": 0,      "rate": 0.00},
    {"min": 20833,  "max": 33332,  "base_tax": 0,      "rate": 0.20},
    {"min": 33333,  "max": 66666,  "base_tax": 2500,   "rate": 0.25},
    {"min": 66667,  "max": 166666, "base_tax": 10833,  "rate": 0.30},
    {"min": 166667, "max": 666666, "base_tax": 40833,  "rate": 0.32},
    {"min": 666667, "max": null,   "base_tax": 200833, "rate": 0.35}
  ]'::jsonb,
  sss_brackets = '[
    {"min": 0,     "max": 4249,   "ee_contribution": 180},
    {"min": 4250,  "max": 4749,   "ee_contribution": 202.50},
    {"min": 4750,  "max": 5249,   "ee_contribution": 225},
    {"min": 5250,  "max": 5749,   "ee_contribution": 247.50},
    {"min": 5750,  "max": 6249,   "ee_contribution": 270},
    {"min": 6250,  "max": 6749,   "ee_contribution": 292.50},
    {"min": 6750,  "max": 7249,   "ee_contribution": 315},
    {"min": 7250,  "max": 7749,   "ee_contribution": 337.50},
    {"min": 7750,  "max": 8249,   "ee_contribution": 360},
    {"min": 8250,  "max": 8749,   "ee_contribution": 382.50},
    {"min": 8750,  "max": 9249,   "ee_contribution": 405},
    {"min": 9250,  "max": 9749,   "ee_contribution": 427.50},
    {"min": 9750,  "max": 10249,  "ee_contribution": 450},
    {"min": 10250, "max": 10749,  "ee_contribution": 472.50},
    {"min": 10750, "max": 11249,  "ee_contribution": 495},
    {"min": 11250, "max": 11749,  "ee_contribution": 517.50},
    {"min": 11750, "max": 12249,  "ee_contribution": 540},
    {"min": 12250, "max": 12749,  "ee_contribution": 562.50},
    {"min": 12750, "max": 13249,  "ee_contribution": 585},
    {"min": 13250, "max": 13749,  "ee_contribution": 607.50},
    {"min": 13750, "max": 14249,  "ee_contribution": 630},
    {"min": 14250, "max": 14749,  "ee_contribution": 652.50},
    {"min": 14750, "max": 15249,  "ee_contribution": 675},
    {"min": 15250, "max": 15749,  "ee_contribution": 697.50},
    {"min": 15750, "max": 16249,  "ee_contribution": 720},
    {"min": 16250, "max": 16749,  "ee_contribution": 742.50},
    {"min": 16750, "max": 17249,  "ee_contribution": 765},
    {"min": 17250, "max": 17749,  "ee_contribution": 787.50},
    {"min": 17750, "max": 18249,  "ee_contribution": 810},
    {"min": 18250, "max": 18749,  "ee_contribution": 832.50},
    {"min": 18750, "max": 19249,  "ee_contribution": 855},
    {"min": 19250, "max": 19749,  "ee_contribution": 877.50},
    {"min": 19750, "max": 20249,  "ee_contribution": 900},
    {"min": 20250, "max": null,   "ee_contribution": 900}
  ]'::jsonb
WHERE id = 1;

-- ─── 3. New table: employee_recurring_deductions ─────────────
CREATE TABLE IF NOT EXISTS employee_recurring_deductions (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid        NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  label       text        NOT NULL,
  amount      numeric(10,2) NOT NULL,
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recurring_deductions_employee
  ON employee_recurring_deductions(employee_id);

-- ─── 4. Recreate payroll_summary view ───────────────────────
DROP VIEW IF EXISTS payroll_summary;

CREATE VIEW payroll_summary AS
SELECT
  pi.id,
  pi.payroll_run_id,
  pi.employee_id,
  pi.regular_hours,
  pi.overtime_hours,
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
