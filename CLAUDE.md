# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev      # Start development server
npm run build    # Production build
npm run lint     # ESLint
npx tsx lib/shifts.test.ts  # Run shift logic tests (only test file in the project)
```

There is no `typecheck` script — run `npx tsc --noEmit` manually.

## Architecture

This is a **Next.js App Router HRIS (Human Resource Information System)** backed by Supabase (PostgreSQL + Auth).

### Route Structure

All authenticated routes live under `app/(app)/` with a shared layout that enforces auth. Auth flows are under `app/auth/`. The main feature areas are:

- `dashboard/` — KPIs, charts, upcoming birthdays; data fetched server-side with `Promise.all()`
- `employees/` — CRUD + bulk CSV/XLSX upload with change detection
- `attendance/` — Records + CSV/XLSX bulk import
- `payroll/` — Payroll run generation (draft → approved) and payslip viewing
- `setup/` — Admin-only: company settings, departments, shifts
- `users/` — User management and role assignment

### Data Flow Pattern

Server `page.tsx` files fetch directly from Supabase and pass data as props to client components. Mutations go through Server Actions in colocated `actions.ts` files (`'use server'`). Actions validate with Zod, return `{ success: boolean, error?: string }`, and call `revalidatePath()`.

### Supabase Clients

- **Server:** `lib/supabase/server.ts` — cookie-based SSR client, use in Server Components and Server Actions
- **Browser:** `lib/supabase/client.ts` — singleton browser client, use in Client Components

Never mix these up — the server client reads cookies from the request context; the browser client uses local storage.

### Auth & RBAC

Session helpers in `lib/auth/session.ts` expose `getCurrentUser()` and `getCurrentProfile()` — both are server-side cached. Client-side equivalents are `useUser()`, `useProfile()`, `usePermissions()` from `lib/auth/client-hooks.ts`.

Four roles (Viewer → User → Moderator → Admin) with granular CRUD permissions defined in `lib/rbac/permissions.ts`. Guard components `<RoleGuard>`, `<PermissionGuard>`, and `<RequireRole>` handle conditional rendering; route-level auth is enforced in `app/(app)/layout.tsx`.

### Key Business Logic

**Shifts** (`lib/shifts.ts`): Three shifts (Morning 08:00–16:00, Afternoon 16:00–23:59, Night overnight). Auto-assigned from `time_in`; manual override supported. Overnight shifts cross midnight and require special handling. Tardiness is deducted from effective hours. The test file `lib/shifts.test.ts` is the reference for expected behavior.

**Payroll** (`lib/payroll.ts`): Per-employee computation over a date range. Splits regular vs. overtime hours (configurable threshold and multiplier stored in `settings` table). Rounds to 2 decimal places.

**Bulk Upload** (`lib/employees/bulk-utils.ts`, `lib/csv-parser.ts`, `lib/xlsx-parser.ts`): Compares incoming records against existing DB rows and produces a diff (new / updated / unchanged). PapaParse handles CSV; `xlsx` library handles Excel.

### Database

Key tables: `employees`, `attendance`, `payroll_runs`, `payroll_items`, `departments`, `shifts`, `settings`, `profiles`.

Useful views: `attendance_detail`, `employees_with_department`, `payroll_summary`.

RPC functions for dashboard aggregations: `get_employees_per_department()`, `get_tardiness_per_department()`, `get_upcoming_birthdays()`.

All shared TypeScript types are in `types/index.ts`.

### UI Conventions

- **Component library:** shadcn/ui (Radix UI primitives) — add new components via `npx shadcn@latest add <component>`
- **Tables:** TanStack React Table; columns defined in per-feature `columns.tsx` files
- **Toast notifications:** Sonner (`sonner` package)
- **Charts:** Recharts
- **Icons:** Lucide React
- **Sidebar nav:** Defined in `lib/menu-list.ts`
- **Shared page-level UI:** `PageHeader`, `KPICard` in `components/ui/shared.tsx`

"deny":[
  "@/notes.md"
  "@/summary.md"
]