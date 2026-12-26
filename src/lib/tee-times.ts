// Day strip and tee-time slots for the member Caddies tab, in the club's time
// zone. Pure (Intl only), so it is easy to test.

import type { components } from '@/api'
import { dateKey, resolveWallTime, zonedDate } from './caddie/zoned'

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
  /** The instant, ISO. */
  teeTime: string
}

/** A club's tee-time settings, from GET /clubs/{id} (minutes after local midnight). */
export type TeeSettings = Pick<
  components['schemas']['PublicClub'],
  'firstTeeMinutes' | 'lastTeeMinutes' | 'teeIntervalMinutes'
>

/** The club-local calendar day of an instant. */
export function localDate(instant: Date, timeZone: string): LocalDate {
  return dateKey(zonedDate(instant, timeZone))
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

/**
 * Tee times the club offers on a day: the first tee, then every interval up to
 * the last one at or before the last tee. Leaves out times already past, and
 * wall-clock times that don't happen that day (clocks going forward); a time
 * that happens twice (clocks going back) is offered once, the first time.
 */
export function teeSlots(
  date: LocalDate,
  now: Date,
  timeZone: string,
  settings: TeeSettings,
): TeeSlot[] {
  const [year, month, day] = ymd(date)
  const slots: TeeSlot[] = []
  // The API keeps the interval at 1 or more; never loop forever if it doesn't.
  const step = Math.max(1, settings.teeIntervalMinutes)
  for (let t = settings.firstTeeMinutes; t <= settings.lastTeeMinutes; t += step) {
    const { at, exists } = resolveWallTime({ year, month, day }, t, timeZone)
    if (exists && at > now) {
      slots.push({ minutes: t, label: formatMinutes(t), teeTime: at.toISOString() })
    }
  }
  return slots
}

export type TeeHour = { hour: number; label: string; slots: TeeSlot[] }

/** Slots grouped by the hour they start in, for the two-step picker. */
export function groupByHour(slots: TeeSlot[]): TeeHour[] {
  const hours: TeeHour[] = []
  for (const slot of slots) {
    const hour = Math.floor(slot.minutes / 60)
    const last = hours.at(-1)
    if (last?.hour === hour) last.slots.push(slot)
    else {
      const label = `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? 'AM' : 'PM'}`
      hours.push({ hour, label, slots: [slot] })
    }
  }
  return hours
}

function ymd(date: LocalDate): [number, number, number] {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number)
  return [y, m, d]
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}
