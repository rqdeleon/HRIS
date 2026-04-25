-- ─── Employee Movement Migration ─────────────────────────────────────────────
-- Run this in Supabase SQL Editor. All changes are additive (no data loss).

-- ─── 1. New columns on employees ─────────────────────────────────────────────
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS date_hired        date,
  ADD COLUMN IF NOT EXISTS contract_end_date date,
  ADD COLUMN IF NOT EXISTS employment_type   text NOT NULL DEFAULT 'regular'
    CHECK (employment_type IN ('regular', 'contractual', 'project-based', 'probationary'));

-- ─── 2. Trainings ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS employee_trainings (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid        NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  title       text        NOT NULL,
  provider    text,
  status      text        NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'ongoing', 'completed')),
  start_date  date,
  end_date    date,
  notes       text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_employee_trainings_employee ON employee_trainings(employee_id);

-- ─── 3. Warnings ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS employee_warnings (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid        NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type        text        NOT NULL DEFAULT 'verbal'
    CHECK (type IN ('verbal', 'written', 'final')),
  subject     text        NOT NULL,
  description text,
  issued_date date        NOT NULL DEFAULT CURRENT_DATE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_employee_warnings_employee ON employee_warnings(employee_id);

-- ─── 4. Notes ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS employee_notes (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid        NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  content     text        NOT NULL,
  category    text        NOT NULL DEFAULT 'general'
    CHECK (category IN ('general', 'previous_company', 'previous_department', 'other')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_employee_notes_employee ON employee_notes(employee_id);

-- ─── 5. Emergency / Contact Persons ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS employee_contacts (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id  uuid        NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  name         text        NOT NULL,
  relationship text        NOT NULL,
  phone        text,
  email        text,
  address      text,
  is_primary   boolean     NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_employee_contacts_employee ON employee_contacts(employee_id);
