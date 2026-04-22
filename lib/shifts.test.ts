/**
 * shifts.test.ts  —  Run with: npx tsx lib/shifts.test.ts
 *
 * Covers every test case specified in the feature requirements.
 */

import {
  assignShift,
  computeTardiness,
  effectiveHours,
  timeToMinutes,
  formatTardiness,
} from './shifts'
import { ShiftRow } from '@/types'

// ─── Mock shift data ─────────────────────────────────────────
const MORNING: ShiftRow = {
  id: 'shift-morning',
  name: 'Morning Shift',
  start_time: '08:00:00',
  end_time: '16:00:00',
  is_overnight: false,
  created_at: '',
}

const AFTERNOON: ShiftRow = {
  id: 'shift-afternoon',
  name: 'Afternoon Shift',
  start_time: '16:00:00',
  end_time: '23:59:00',
  is_overnight: false,
  created_at: '',
}

const NIGHT: ShiftRow = {
  id: 'shift-night',
  name: 'Night Shift',
  start_time: '23:59:00',
  end_time: '08:00:00',
  is_overnight: true,
  created_at: '',
}

const ALL_SHIFTS = [MORNING, AFTERNOON, NIGHT]

// ─── Tiny test runner ────────────────────────────────────────
let passed = 0
let failed = 0

function test(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) {
    console.log(`  ✅ ${label}`)
    passed++
  } else {
    console.error(`  ❌ ${label}`)
    console.error(`     expected: ${JSON.stringify(expected)}`)
    console.error(`     got:      ${JSON.stringify(actual)}`)
    failed++
  }
}

// ─── SHIFT ASSIGNMENT TESTS ──────────────────────────────────
console.log('\n── Shift Assignment ─────────────────────────────────')

test('07:59 → no shift assigned',
  assignShift('07:59', ALL_SHIFTS),
  null)

test('08:00 → Morning Shift',
  assignShift('08:00', ALL_SHIFTS)?.name,
  'Morning Shift')

test('08:05 → Morning Shift',
  assignShift('08:05', ALL_SHIFTS)?.name,
  'Morning Shift')

test('12:00 → Morning Shift',
  assignShift('12:00', ALL_SHIFTS)?.name,
  'Morning Shift')

test('15:59 → Morning Shift',
  assignShift('15:59', ALL_SHIFTS)?.name,
  'Morning Shift')

test('16:00 → Afternoon Shift',
  assignShift('16:00', ALL_SHIFTS)?.name,
  'Afternoon Shift')

test('16:10 → Afternoon Shift',
  assignShift('16:10', ALL_SHIFTS)?.name,
  'Afternoon Shift')

test('20:00 → Afternoon Shift',
  assignShift('20:00', ALL_SHIFTS)?.name,
  'Afternoon Shift')

test('23:59 → Night Shift',
  assignShift('23:59', ALL_SHIFTS)?.name,
  'Night Shift')

test('00:00 → Night Shift (overnight, after midnight)',
  assignShift('00:00', ALL_SHIFTS)?.name,
  'Night Shift')

test('01:00 → Night Shift (overnight)',
  assignShift('01:00', ALL_SHIFTS)?.name,
  'Night Shift')

test('07:59 → Night Shift (overnight, last window)',
  assignShift('07:59', ALL_SHIFTS)?.name,
  'Night Shift')

// ─── TARDINESS TESTS — MORNING ───────────────────────────────
console.log('\n── Tardiness: Morning Shift (08:00) ─────────────────')

test('08:00 → 0 min tardiness (on time)',
  computeTardiness('08:00', MORNING), 0)

test('08:15 → 15 min tardiness',
  computeTardiness('08:15', MORNING), 15)

test('08:30 → 30 min tardiness',
  computeTardiness('08:30', MORNING), 30)

test('09:00 → 60 min tardiness',
  computeTardiness('09:00', MORNING), 60)

test('07:50 → 0 min tardiness (arrived early)',
  computeTardiness('07:50', MORNING), 0)

test('07:59 → 0 min tardiness (arrived early)',
  computeTardiness('07:59', MORNING), 0)

// ─── TARDINESS TESTS — AFTERNOON ─────────────────────────────
console.log('\n── Tardiness: Afternoon Shift (16:00) ───────────────')

test('16:00 → 0 min tardiness (on time)',
  computeTardiness('16:00', AFTERNOON), 0)

test('16:20 → 20 min tardiness',
  computeTardiness('16:20', AFTERNOON), 20)

test('15:45 → 0 min tardiness (early)',
  computeTardiness('15:45', AFTERNOON), 0)

// ─── TARDINESS TESTS — NIGHT (OVERNIGHT) ─────────────────────
console.log('\n── Tardiness: Night Shift (23:59→08:00 overnight) ───')

test('23:59 → 0 min tardiness (on time)',
  computeTardiness('23:59', NIGHT), 0)

test('00:05 → 6 min tardiness (crossed midnight)',
  computeTardiness('00:05', NIGHT), 6)

test('01:00 → 61 min tardiness (1h 1m late)',
  computeTardiness('01:00', NIGHT), 61)

test('23:45 → 0 min tardiness (early)',
  computeTardiness('23:45', NIGHT), 0)

// ─── EFFECTIVE HOURS TESTS ────────────────────────────────────
console.log('\n── Effective Hours (after tardiness deduction) ──────')

test('8h worked, 0 min late → 8.00 effective hrs',
  effectiveHours(8, 0), 8)

test('8h worked, 30 min late → 7.50 effective hrs',
  effectiveHours(8, 30), 7.5)

test('8h worked, 60 min late → 7.00 effective hrs',
  effectiveHours(8, 60), 7)

test('1h worked, 90 min late → 0 (never negative)',
  effectiveHours(1, 90), 0)

test('8.5h worked, 15 min late → 8.25 effective hrs',
  effectiveHours(8.5, 15), 8.25)

// ─── FORMAT TARDINESS ────────────────────────────────────────
console.log('\n── Format Tardiness ─────────────────────────────────')

test('0 → "On time"',     formatTardiness(0),  'On time')
test('5 → "5 min late"',  formatTardiness(5),  '5 min late')
test('60 → "1h late"',    formatTardiness(60), '1h late')
test('75 → "1h 15m late"', formatTardiness(75), '1h 15m late')
test('125 → "2h 5m late"', formatTardiness(125), '2h 5m late')

// ─── SUMMARY ─────────────────────────────────────────────────
console.log(`\n── Results: ${passed} passed, ${failed} failed ──────────────\n`)
if (failed > 0) process.exit(1)
