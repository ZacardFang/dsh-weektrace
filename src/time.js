const DAY_MS = 86_400_000
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const CLOCK_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

const formatterCache = new Map()

function formatter(timeZone) {
  let value = formatterCache.get(timeZone)
  if (!value) {
    value = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
    formatterCache.set(timeZone, value)
  }
  return value
}

export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== 'string' || !timeZone || timeZone.length > 80) return false
  try {
    formatter(timeZone).format(0)
    return true
  } catch {
    return false
  }
}

export function parseDate(value) {
  const match = DATE_RE.exec(String(value ?? ''))
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const probe = new Date(Date.UTC(year, month - 1, day))
  if (
    probe.getUTCFullYear() !== year
    || probe.getUTCMonth() !== month - 1
    || probe.getUTCDate() !== day
  ) return null
  return { year, month, day }
}

export function parseClock(value) {
  const match = CLOCK_RE.exec(String(value ?? ''))
  if (!match) return null
  return { hour: Number(match[1]), minute: Number(match[2]) }
}

export function dateString(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function addDays(value, days) {
  const parsed = typeof value === 'string' ? parseDate(value) : value
  if (!parsed) throw new Error(`Invalid local date: ${value}`)
  const next = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + days))
  return dateString(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate())
}

/** Calendar fields at an instant, in the requested IANA zone. */
export function zonedParts(ms, timeZone) {
  const parts = formatter(timeZone).formatToParts(new Date(ms))
  const out = {}
  for (const part of parts) {
    if (part.type !== 'literal') out[part.type] = Number(part.value)
  }
  const dow = new Date(Date.UTC(out.year, out.month - 1, out.day, out.hour, out.minute, out.second)).getUTCDay()
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour === 24 ? 0 : out.hour,
    minute: out.minute,
    second: out.second,
    dayOfWeek: dow === 0 ? 7 : dow,
    date: dateString(out.year, out.month, out.day),
  }
}

export function localDateAt(ms, timeZone) {
  return zonedParts(ms, timeZone).date
}

/** Convert a wall-clock date/time in a zone to a UTC instant. */
export function wallTimeToUtc(date, hour, minute, timeZone) {
  const parsed = parseDate(date)
  if (!parsed) throw new Error(`Invalid local date: ${date}`)
  const target = Date.UTC(parsed.year, parsed.month - 1, parsed.day, hour, minute, 0)
  let guess = target
  for (let i = 0; i < 4; i += 1) {
    const p = zonedParts(guess, timeZone)
    const observed = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
    const delta = target - observed
    if (delta === 0) return guess
    guess += delta
  }
  return guess
}

/** Monday 00:00 through next Monday 00:00, as instants and local dates. */
export function localWeekBounds(ms, timeZone) {
  const p = zonedParts(ms, timeZone)
  const weekStartDate = addDays(p.date, -(p.dayOfWeek - 1))
  const weekEndDate = addDays(weekStartDate, 7)
  return {
    weekStartDate,
    weekEndDate,
    startMs: wallTimeToUtc(weekStartDate, 0, 0, timeZone),
    endMs: wallTimeToUtc(weekEndDate, 0, 0, timeZone),
  }
}

export function assertWeekStart(weekStart, timeZone) {
  const parsed = parseDate(weekStart)
  if (!parsed) throw new Error('周起始日期格式应为 YYYY-MM-DD。')
  const probe = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay()
  if (probe !== 1) throw new Error('周起始日期必须是周一。')
  const bounds = localWeekBounds(wallTimeToUtc(weekStart, 12, 0, timeZone), timeZone)
  if (bounds.weekStartDate !== weekStart) throw new Error('该日期不是该时区的周一。')
  return bounds
}

export function lastCompletedWeekStart(nowMs, timeZone) {
  return addDays(localWeekBounds(nowMs, timeZone).weekStartDate, -7)
}

export function isoWeek(weekStart) {
  const parsed = parseDate(weekStart)
  if (!parsed) throw new Error(`Invalid week: ${weekStart}`)
  const date = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day))
  const day = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - day)
  const isoYear = date.getUTCFullYear()
  const yearStart = new Date(Date.UTC(isoYear, 0, 1))
  const week = Math.ceil((((date - yearStart) / DAY_MS) + 1) / 7)
  return { year: isoYear, week }
}

export function compactRange(weekStart, weekEndDate) {
  const a = parseDate(weekStart)
  const b = parseDate(weekEndDate)
  const left = `${String(a.month).padStart(2, '0')}.${String(a.day).padStart(2, '0')}`
  const right = `${String(b.month).padStart(2, '0')}.${String(b.day).padStart(2, '0')}`
  return a.year === b.year ? `${left} — ${right}` : `${a.year}.${left} — ${b.year}.${right}`
}

export function dateRangeForShare(weekStart, weekEndDate) {
  const a = parseDate(weekStart)
  const b = parseDate(weekEndDate)
  return `${a.year}.${String(a.month).padStart(2, '0')}.${String(a.day).padStart(2, '0')} — ${String(b.month).padStart(2, '0')}.${String(b.day).padStart(2, '0')}`
}

export function normalizeSchedule(input, fallback = {}) {
  const timeZone = String(input?.timezone ?? fallback.timezone ?? 'Asia/Shanghai')
  const time = String(input?.time ?? fallback.time ?? '11:00')
  const dayOfWeek = Number(input?.dayOfWeek ?? fallback.dayOfWeek ?? 1)
  const enabled = typeof input?.enabled === 'boolean' ? input.enabled : (fallback.enabled ?? true)
  const maxCatchUpWeeks = Math.max(1, Math.min(26, Number(input?.maxCatchUpWeeks ?? fallback.maxCatchUpWeeks ?? 8)))
  if (!isValidTimeZone(timeZone)) throw new Error('时区无效，请填写 IANA 时区，例如 Asia/Shanghai。')
  if (!parseClock(time)) throw new Error('时间格式应为 HH:mm，例如 11:00。')
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) throw new Error('星期必须是 1（周一）到 7（周日）。')
  return { enabled, dayOfWeek, time, timezone: timeZone, maxCatchUpWeeks }
}

export function occurrenceAt(date, schedule) {
  const clock = parseClock(schedule.time)
  return wallTimeToUtc(date, clock.hour, clock.minute, schedule.timezone)
}

function occurrenceForDate(date, schedule) {
  const at = occurrenceAt(date, schedule)
  return { at, date, editionStart: addDays(localWeekBounds(at, schedule.timezone).weekStartDate, -7) }
}

/** The most recent scheduled occurrence at or before now. */
export function latestOccurrence(nowMs, schedule) {
  const week = localWeekBounds(nowMs, schedule.timezone).weekStartDate
  let date = addDays(week, schedule.dayOfWeek - 1)
  let at = occurrenceAt(date, schedule)
  if (at > nowMs) {
    date = addDays(date, -7)
    at = occurrenceAt(date, schedule)
  }
  return occurrenceForDate(date, schedule)
}

/**
 * Quiet first-boot baseline. If this week's pass already happened, leave the
 * previous occurrence unhandled so it runs once now; otherwise start from the
 * most recent occurrence so nothing before installation is backfilled.
 */
export function baselineOccurrence(nowMs, schedule) {
  const latest = latestOccurrence(nowMs, schedule)
  const thisWeek = localWeekBounds(nowMs, schedule.timezone).weekStartDate
  const latestWeek = localWeekBounds(latest.at, schedule.timezone).weekStartDate
  return latestWeek === thisWeek ? occurrenceAt(addDays(latest.date, -7), schedule) : latest.at
}

export function nextOccurrence(nowMs, schedule) {
  const latest = latestOccurrence(nowMs, schedule)
  const date = latest.at > nowMs ? latest.date : addDays(latest.date, 7)
  return occurrenceForDate(date, schedule)
}

/** Occurrences strictly after lastOccurrenceAt and no later than now. */
export function occurrencesAfter(lastOccurrenceAt, nowMs, schedule, limit = 52) {
  if (nowMs - lastOccurrenceAt > DAY_MS * 3660) {
    throw new Error('上次编发时间过于久远，无法安全补跑。')
  }
  const local = zonedParts(lastOccurrenceAt, schedule.timezone)
  let date = local.date
  const result = []
  for (let i = 0; i < limit; i += 1) {
    date = addDays(date, 7)
    const at = occurrenceAt(date, schedule)
    if (at > nowMs) break
    if (at > lastOccurrenceAt) result.push(occurrenceForDate(date, schedule))
  }
  return result
}

export function nextWeekdayLabel(dayOfWeek, locale = 'zh') {
  const zh = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const en = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  return (locale.startsWith('zh') ? zh : en)[dayOfWeek]
}

export { DAY_MS }
