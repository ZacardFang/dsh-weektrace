import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addDays,
  assertWeekStart,
  baselineOccurrence,
  compactRange,
  isValidTimeZone,
  isoWeek,
  lastCompletedWeekStart,
  latestOccurrence,
  localWeekBounds,
  nextOccurrence,
  normalizeSchedule,
  occurrencesAfter,
  parseClock,
  wallTimeToUtc,
} from '../src/time.js'

const TZ = 'Asia/Shanghai'
const MONDAY_AFTER = Date.parse('2026-12-21T18:39:00+08:00')
const SCHEDULE = normalizeSchedule({})

test('local week is Monday 00:00 through next Monday 00:00', () => {
  const bounds = localWeekBounds(MONDAY_AFTER, TZ)
  assert.equal(bounds.weekStartDate, '2026-12-21')
  assert.equal(bounds.weekEndDate, '2026-12-28')
  assert.equal(new Date(bounds.startMs).toISOString(), '2026-12-20T16:00:00.000Z')
  assert.equal(new Date(bounds.endMs).toISOString(), '2026-12-27T16:00:00.000Z')
  assert.equal(lastCompletedWeekStart(MONDAY_AFTER, TZ), '2026-12-14')
  assert.equal(compactRange('2026-12-14', addDays('2026-12-21', -1)), '12.14 — 12.20')
  assert.deepEqual(isoWeek('2026-12-14'), { week: 51, year: 2026 })
})

test('invalid dates, clocks and zones are rejected', () => {
  assert.equal(parseClock('11:00').hour, 11)
  assert.equal(parseClock('24:00'), null)
  assert.equal(parseClock('9:00'), null)
  assert.equal(isValidTimeZone('Mars/Olympus'), false)
  assert.equal(isValidTimeZone('Asia/Shanghai'), true)
  assert.throws(() => assertWeekStart('2026-12-15', TZ), /周一/)
  assert.throws(() => normalizeSchedule({ time: '99:00' }), /HH:mm/)
  assert.throws(() => normalizeSchedule({ timezone: 'Not/AZone' }), /时区/)
})

test('the next occurrence precedes the weekly trigger and is due at exactly 11:00', () => {
  const before = Date.parse('2026-12-21T10:59:00+08:00')
  const due = Date.parse('2026-12-21T11:00:00+08:00')
  assert.equal(nextOccurrence(before, SCHEDULE).editionStart, '2026-12-14')
  assert.equal(nextOccurrence(before, SCHEDULE).at, due)
  assert.equal(latestOccurrence(before, SCHEDULE).editionStart, '2026-12-07')
  assert.equal(latestOccurrence(due, SCHEDULE).editionStart, '2026-12-14')
  const baseline = baselineOccurrence(MONDAY_AFTER, SCHEDULE)
  assert.deepEqual(occurrencesAfter(baseline, MONDAY_AFTER, SCHEDULE).map((item) => item.editionStart), ['2026-12-14'])
  assert.deepEqual(occurrencesAfter(due, due, SCHEDULE), [])
})

test('first boot on a Wednesday catches up the Monday pass in the same local week', () => {
  const now = Date.parse('2026-12-23T09:00:00+08:00')
  const baseline = baselineOccurrence(now, SCHEDULE)
  assert.deepEqual(occurrencesAfter(baseline, now, SCHEDULE).map((item) => item.editionStart), ['2026-12-14'])
  const mondayMorning = Date.parse('2026-12-21T09:00:00+08:00')
  assert.deepEqual(occurrencesAfter(baselineOccurrence(mondayMorning, SCHEDULE), mondayMorning, SCHEDULE), [])
})

test('wall clock conversion survives a DST week', () => {
  const bounds = localWeekBounds(Date.parse('2026-03-08T15:00:00Z'), 'America/New_York')
  assert.equal(bounds.weekStartDate, '2026-03-02')
  assert.equal(bounds.weekEndDate, '2026-03-09')
  assert.equal((bounds.endMs - bounds.startMs) / 3_600_000, 167)
  assert.equal(wallTimeToUtc('2026-03-09', 11, 0, 'America/New_York') - wallTimeToUtc('2026-03-02', 11, 0, 'America/New_York'), 7 * 86_400_000 - 3_600_000)
})

test('schedule normalisation preserves the explicit zone and bounds', () => {
  const value = normalizeSchedule({ timezone: 'Europe/Berlin', weekday: undefined, dayOfWeek: 7, time: '09:30' })
  assert.deepEqual(value, { enabled: true, dayOfWeek: 7, time: '09:30', timezone: 'Europe/Berlin', maxCatchUpWeeks: 8 })
})
