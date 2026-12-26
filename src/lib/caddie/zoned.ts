// Calendar dates and wall-clock times in a club's IANA timezone, with Intl only
// (no date library). condor-api reads availability in the club's timezone
// (clubs.timezone), so the Availability screen does the same.

/** A calendar date, with no time or zone. month is 1–12. */
export type LocalDate = { year: number; month: number; day: number }

const DAY_MS = 86_400_000
const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(timeZone: string) {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    formatters.set(timeZone, f)
  }
  return f
}

/** The wall-clock date and time of an instant in a timezone. */
export function zonedParts(at: Date, timeZone: string) {
  const parts: Record<string, number> = {}
  for (const p of formatter(timeZone).formatToParts(at)) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value)
  }
  return {
    year: parts.year!,
    month: parts.month!,
    day: parts.day!,
    // Some engines print midnight as 24 with hour12: false.
    hour: parts.hour! % 24,
    minute: parts.minute!,
    second: parts.second!,
  }
}

/** UTC offset of a timezone at an instant, in ms (e.g. -5h for New York in winter). */
function offsetMs(at: Date, timeZone: string) {
  const p = zonedParts(at, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return asUtc - Math.floor(at.getTime() / 1000) * 1000
}

/**
 * The instant at `minutes` past midnight on `date` in `timeZone`, by
 * condor-api's rules: a time that happens twice (fall back) is the earlier one,
 * and a time that never happens (spring forward) moves forward by the gap, with
 * `exists` false.
 */
export function resolveWallTime(
  date: LocalDate,
  minutes: number,
  timeZone: string,
): { at: Date; exists: boolean } {
  const wall = Date.UTC(date.year, date.month - 1, date.day) + minutes * 60_000
  // The offsets on either side of any change near this time.
  const before = offsetMs(new Date(wall - DAY_MS), timeZone)
  const after = offsetMs(new Date(wall + DAY_MS), timeZone)
  if (before === after) return { at: new Date(wall - before), exists: true }
  const fits = [wall - before, wall - after]
    .filter((t) => offsetMs(new Date(t), timeZone) === wall - t)
    .sort((a, b) => a - b)
  return { at: new Date(fits[0] ?? wall - before), exists: fits.length > 0 }
}

/** resolveWallTime's instant alone. */
export function zonedInstant(date: LocalDate, minutes: number, timeZone: string): Date {
  return resolveWallTime(date, minutes, timeZone).at
}

/** The calendar date of an instant in a timezone. */
export function zonedDate(at: Date, timeZone: string): LocalDate {
  const { year, month, day } = zonedParts(at, timeZone)
  return { year, month, day }
}

/** Minutes past local midnight of an instant in a timezone. */
export function zonedMinutes(at: Date, timeZone: string): number {
  const p = zonedParts(at, timeZone)
  return p.hour * 60 + p.minute
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const d = new Date(Date.UTC(date.year, date.month - 1, date.day) + days * DAY_MS)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(date: LocalDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay()
}

/** The Sunday on or before a date (the Figma week strip starts on Sunday). */
export function startOfWeek(date: LocalDate): LocalDate {
  return addDays(date, -weekday(date))
}

/** "2026-12-06", which also sorts and compares as a string. */
export function dateKey(date: LocalDate): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.year}-${pad(date.month)}-${pad(date.day)}`
}

export function sameDate(a: LocalDate, b: LocalDate) {
  return dateKey(a) === dateKey(b)
}

const WEEKDAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export const weekdayShort = (date: LocalDate) => WEEKDAY_SHORT[weekday(date)]!

/** "Sunday, December 6". */
export function longDate(date: LocalDate) {
  return `${WEEKDAY_LONG[weekday(date)]}, ${MONTH_LONG[date.month - 1]} ${date.day}`
}

/** "Sat, Dec 12". */
export function shortDate(date: LocalDate) {
  return `${WEEKDAY_LONG[weekday(date)]!.slice(0, 3)}, ${MONTH_LONG[date.month - 1]!.slice(0, 3)} ${date.day}`
}

/** "6:00 AM" for 360. */
export function clockTime(minutes: number) {
  const h = Math.floor(minutes / 60) % 24
  const m = minutes % 60
  const suffix = h < 12 ? 'AM' : 'PM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`
}
