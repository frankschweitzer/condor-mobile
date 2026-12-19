// Availability screen (Figma 15:126): the start times a caddie taps, mapped to
// condor-api availability windows and back.
//
// condor-api books a caddie for tee time T at a club only when their windows
// there cover all of [T, T + clubs.defaultRoundMinutes) (BE-15/BE-16). So a
// run of picked start times a … b becomes one window [a, b + round), and a
// start time shows as picked when the club-day's windows cover [T, T + round).
// Windows can overlap, so a time between two runs can read back as picked: it
// really is bookable then.

import { type LocalDate, zonedInstant, zonedDate, zonedMinutes, dateKey } from './zoned'

export const SLOT_MINUTES = 30
/** First and last start times shown: 6:00 AM to 4:30 PM. */
export const FIRST_SLOT = 6 * 60
export const LAST_SLOT = 16 * 60 + 30
export const NOON = 12 * 60
/** Used until the club's own defaultRoundMinutes has loaded. */
export const FALLBACK_ROUND_MINUTES = 240

export const ALL_SLOTS: number[] = Array.from(
  { length: (LAST_SLOT - FIRST_SLOT) / SLOT_MINUTES + 1 },
  (_, i) => FIRST_SLOT + i * SLOT_MINUTES,
)

/** An interval in minutes past the day's local midnight; end is exclusive. */
export type Span = { start: number; end: number }

/** Joins overlapping and touching spans. */
export function mergeSpans(spans: Span[]): Span[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start)
  const out: Span[] = []
  for (const s of sorted) {
    const last = out[out.length - 1]
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end)
    else out.push({ ...s })
  }
  return out
}

/** Start times whose whole round [T, T + round) the spans cover. */
export function coveredSlots(spans: Span[], roundMinutes: number, slots = ALL_SLOTS): number[] {
  const merged = mergeSpans(spans)
  return slots.filter((t) => merged.some((s) => s.start <= t && t + roundMinutes <= s.end))
}

/** Picked start times → windows, one per run of consecutive start times. */
export function slotsToSpans(slots: Iterable<number>, roundMinutes: number): Span[] {
  const sorted = [...new Set(slots)].sort((a, b) => a - b)
  const spans: Span[] = []
  let runStart: number | null = null
  let prev = 0
  for (const t of sorted) {
    if (runStart === null) runStart = t
    else if (t !== prev + SLOT_MINUTES) {
      spans.push({ start: runStart, end: prev + roundMinutes })
      runStart = t
    }
    prev = t
  }
  if (runStart !== null) spans.push({ start: runStart, end: prev + roundMinutes })
  return spans
}

/** An occurrence (or window) from the API, as instants. */
export type Interval = { startAt: string; endAt: string }

/**
 * The part of an occurrence that falls on `date` in the club's timezone, in
 * minutes past local midnight (an occurrence that runs past midnight ends at
 * 24:00 or later on its start day), or null if it isn't on that date.
 */
export function spanOnDate(interval: Interval, date: LocalDate, timeZone: string): Span | null {
  const start = new Date(interval.startAt)
  const end = new Date(interval.endAt)
  const dayStart = zonedInstant(date, 0, timeZone)
  const dayEnd = zonedInstant(date, 24 * 60, timeZone)
  if (end <= dayStart || start >= dayEnd) return null
  const from = start <= dayStart ? 0 : zonedMinutes(start, timeZone)
  const to =
    from +
    (Math.min(end.getTime(), dayEnd.getTime()) - Math.max(start.getTime(), dayStart.getTime())) /
      60_000
  return { start: from, end: to }
}

/** True when an instant's local date in the club's timezone is `date`. */
export function startsOn(startAt: string, date: LocalDate, timeZone: string) {
  return dateKey(zonedDate(new Date(startAt), timeZone)) === dateKey(date)
}

/** A window the day editor may change: a one-off that starts on the day. */
export type EditableWindow = { id: string; startAt: string; endAt: string }

export type WindowOp =
  | { kind: 'create'; startAt: string; endAt: string }
  | { kind: 'update'; id: string; startAt: string; endAt: string }
  | { kind: 'delete'; id: string }

/**
 * The API calls that turn a day's one-off windows into the picked start times.
 * Existing windows are reused in order (PATCH) before any are created or
 * deleted. Recurring windows are never touched: the screen shows their times
 * as locked.
 */
export function planDay(opts: {
  date: LocalDate
  timeZone: string
  roundMinutes: number
  picked: Iterable<number>
  existing: EditableWindow[]
}): WindowOp[] {
  const { date, timeZone, roundMinutes, existing } = opts
  const wanted = slotsToSpans(opts.picked, roundMinutes).map((s) => ({
    startAt: zonedInstant(date, s.start, timeZone).toISOString(),
    endAt: zonedInstant(date, s.end, timeZone).toISOString(),
  }))
  const sameInstant = (a: string, b: string) => new Date(a).getTime() === new Date(b).getTime()
  const current = [...existing].sort((a, b) => a.startAt.localeCompare(b.startAt))

  // Keep exact matches as they are.
  const unmatched = current.filter(
    (w) => !wanted.some((x) => sameInstant(x.startAt, w.startAt) && sameInstant(x.endAt, w.endAt)),
  )
  const toMake = wanted.filter(
    (x) => !current.some((w) => sameInstant(x.startAt, w.startAt) && sameInstant(x.endAt, w.endAt)),
  )

  const ops: WindowOp[] = []
  toMake.forEach((x, i) => {
    const reuse = unmatched[i]
    ops.push(reuse ? { kind: 'update', id: reuse.id, ...x } : { kind: 'create', ...x })
  })
  for (const w of unmatched.slice(toMake.length)) ops.push({ kind: 'delete', id: w.id })
  // Deletes first, so a shrinking day never briefly overlaps itself.
  return [...ops.filter((o) => o.kind === 'delete'), ...ops.filter((o) => o.kind !== 'delete')]
}
