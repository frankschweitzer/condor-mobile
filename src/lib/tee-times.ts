// Day strip and tee-time slots for the member Caddies tab, in the club's time
// zone. Pure (Intl only), so it is easy to test.

/** A calendar day, YYYY-MM-DD. */
export type LocalDate = string

export type DayOption = {
  date: LocalDate
  /** "NOW" for today, else the weekday ("SUN"). */
  label: string
  /** "Today" for today, else the day of the month ("6"). */
  value: string
}

export type TeeSlot = {
  /** Minutes after local midnight. */
  minutes: number
  /** "7:30 AM" */
  label: string
}

/** First and last tee time offered, and the step between them (minutes). */
export const FIRST_TEE = 6 * 60
export const LAST_TEE = 17 * 60
export const TEE_STEP = 30

function parts(instant: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const out: Record<string, number> = {}
  for (const p of fmt.formatToParts(instant)) {
    if (p.type !== 'literal') out[p.type] = Number(p.value)
  }
  const get = (k: string) => out[k] ?? 0
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  }
}

/** The club-local calendar day of an instant. */
export function localDate(instant: Date, timeZone: string): LocalDate {
  const p = parts(instant, timeZone)
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`
}

/** Minutes after local midnight of an instant, in the club's zone. */
export function localMinutes(instant: Date, timeZone: string): number {
  const p = parts(instant, timeZone)
  return p.hour * 60 + p.minute
}

/** The zone's UTC offset at an instant, in milliseconds (east is positive). */
function offsetAt(instant: Date, timeZone: string): number {
  const p = parts(instant, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000
}

/**
 * The instant of a club-local wall time. Tee times (6 AM to 5 PM) never fall
 * inside a DST change, which happens at night.
 */
export function zonedInstant(date: LocalDate, minutes: number, timeZone: string): Date {
  const [y, m, d] = ymd(date)
  const wall = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60)
  const first = wall - offsetAt(new Date(wall), timeZone)
  const second = wall - offsetAt(new Date(first), timeZone)
  return new Date(Math.min(first, second))
}

/** Adds days to a calendar day. */
export function addDays(date: LocalDate, days: number): LocalDate {
  const [y, m, d] = ymd(date)
  const next = new Date(Date.UTC(y, m - 1, d + days))
  return next.toISOString().slice(0, 10)
}

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

/** Today and the next `count - 1` days at the club. */
export function dayOptions(now: Date, timeZone: string, count = 7): DayOption[] {
  const today = localDate(now, timeZone)
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i)
    if (i === 0) return { date, label: 'NOW', value: 'Today' }
    const [y, m, d] = ymd(date)
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    return { date, label: WEEKDAYS[weekday] ?? '', value: String(d) }
  })
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const suffix = h < 12 ? 'AM' : 'PM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${pad(m)} ${suffix}`
}

/** Tee times offered on a day; on today, only those still ahead. */
export function teeSlots(date: LocalDate, now: Date, timeZone: string): TeeSlot[] {
  const today = localDate(now, timeZone)
  const earliest = date === today ? localMinutes(now, timeZone) : -1
  const slots: TeeSlot[] = []
  for (let t = FIRST_TEE; t <= LAST_TEE; t += TEE_STEP) {
    if (t > earliest) slots.push({ minutes: t, label: formatMinutes(t) })
  }
  return slots
}

function ymd(date: LocalDate): [number, number, number] {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number)
  return [y, m, d]
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}
