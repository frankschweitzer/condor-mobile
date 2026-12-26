// Availability screen (Figma 15:126): the half-hour steps a caddie taps, mapped
// to condor-api availability windows and back.
//
// condor-api books a caddie for tee time T at a club only when their windows
// there, joined up, cover all of [T, T + clubs.defaultRoundMinutes)
// (BE-15/BE-16). A picked step S stands for every tee time from S up to the
// next step, S + 29 minutes at the latest (tee times are whole minutes). So a
// run of picked steps a … b becomes one window [a, b + 29 min + round).
//
// A step shows as picked when the windows cover [S, S + round). That stops the
// window above one minute short of the next step, and still reads windows saved
// before steps covered their whole half hour. Windows can overlap, so a step
// between two runs can read back as picked: it really is bookable then.
//
// Everything is compared as instants, so days when the clocks change work too.

import type { TeeSettings } from '@/lib/tee-times'
import { type LocalDate, dateKey, resolveWallTime, zonedDate } from './zoned'

export const STEP_MINUTES = 30
export const NOON = 12 * 60

const MINUTE_MS = 60_000
/** From a step to the last tee time it covers. */
const STEP_REACH_MS = (STEP_MINUTES - 1) * MINUTE_MS
/** condor-api's longest window. */
const MAX_WINDOW_MS = 24 * 60 * MINUTE_MS

/** A half-hour step: its wall-clock time and, on the chosen day, its instant. */
export type Step = { minutes: number; at: number }

/**
 * The steps shown for a day: from the club's first tee rounded down to a half
 * hour, through the last tee. Leaves out steps that don't happen that day
 * (clocks going forward).
 */
export function daySteps(
  date: LocalDate,
  timeZone: string,
  club: Pick<TeeSettings, 'firstTeeMinutes' | 'lastTeeMinutes'>,
): Step[] {
  const steps: Step[] = []
  const first = Math.floor(club.firstTeeMinutes / STEP_MINUTES) * STEP_MINUTES
  for (let minutes = first; minutes <= club.lastTeeMinutes; minutes += STEP_MINUTES) {
    const { at, exists } = resolveWallTime(date, minutes, timeZone)
    if (exists) steps.push({ minutes, at: at.getTime() })
  }
  return steps
}

/** True when the last tee time a step covers is now or already gone. */
export function isPastStep(step: Step, now: Date): boolean {
  return step.at + STEP_REACH_MS <= now.getTime()
}

/** An occurrence (or window) from the API. */
export type Interval = { startAt: string; endAt: string }

/** Instants in ms; end is exclusive. */
export type Span = { start: number; end: number }

export function toSpan(interval: Interval): Span {
  return { start: Date.parse(interval.startAt), end: Date.parse(interval.endAt) }
}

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

/** The steps (in minutes) whose own round [S, S + round) the spans cover. */
export function coveredSteps(spans: Span[], steps: Step[], roundMinutes: number): number[] {
  const merged = mergeSpans(spans)
  const round = roundMinutes * MINUTE_MS
  return steps
    .filter(({ at }) => merged.some((s) => s.start <= at && at + round <= s.end))
    .map((s) => s.minutes)
}

/** True when an instant's local date in the club's timezone is `date`. */
export function startsOn(startAt: string, date: LocalDate, timeZone: string) {
  return dateKey(zonedDate(new Date(startAt), timeZone)) === dateKey(date)
}

/** Bookable tee times, first to last, both included (ms). */
type TeeRange = { first: number; last: number }

/** Joins ranges with no whole minute between them. */
function joinRanges(ranges: TeeRange[]): TeeRange[] {
  const sorted = [...ranges].sort((a, b) => a.first - b.first)
  const out: TeeRange[] = []
  for (const r of sorted) {
    const prev = out[out.length - 1]
    if (prev && r.first - prev.last <= MINUTE_MS) prev.last = Math.max(prev.last, r.last)
    else out.push({ ...r })
  }
  return out
}

/** A span as windows of at most 24 hours that together cover it. */
function splitLong({ start, end }: Span): Span[] {
  if (end - start <= MAX_WINDOW_MS) return [{ start, end }]
  // They overlap rather than touch, so both start on the day being edited.
  return [
    { start, end: start + MAX_WINDOW_MS },
    { start: end - MAX_WINDOW_MS, end },
  ]
}

/**
 * The part of a day's saved windows that the screen can't show, which a save
 * must keep: tee times before the first step or after the last one's half hour,
 * and windows out there too short for a round.
 */
function outsideRange(saved: Span[], steps: Step[], round: number) {
  const visibleFrom = steps[0]!.at
  const visibleTo = steps[steps.length - 1]!.at + STEP_REACH_MS
  const ranges: TeeRange[] = []
  const short: Span[] = []
  for (const s of mergeSpans(saved)) {
    const lastTee = s.end - round
    if (lastTee < s.start) {
      if (s.start < visibleFrom || s.start > visibleTo) short.push(s)
      continue
    }
    if (s.start < visibleFrom) {
      ranges.push({ first: s.start, last: Math.min(lastTee, visibleFrom - MINUTE_MS) })
    }
    if (lastTee > visibleTo) {
      ranges.push({ first: Math.max(s.start, visibleTo + MINUTE_MS), last: lastTee })
    }
  }
  return { ranges, short }
}

/** A window the day editor may change: a one-off that starts on the day. */
export type EditableWindow = { id: string; startAt: string; endAt: string }

export type WindowOp =
  | { kind: 'create'; startAt: string; endAt: string }
  | { kind: 'update'; id: string; startAt: string; endAt: string }
  | { kind: 'delete'; id: string }

/**
 * The API calls that turn a day's one-off windows into the picked steps.
 * Availability outside the steps shown is kept. Existing windows are reused in
 * order (PATCH) before any are created or deleted. Recurring windows are never
 * touched: the screen shows their times as locked.
 */
export function planDay(opts: {
  steps: Step[]
  roundMinutes: number
  /** Picked steps, in minutes. */
  picked: Iterable<number>
  existing: EditableWindow[]
  now: Date
}): WindowOp[] {
  const { steps, existing, now } = opts
  if (steps.length === 0) return []
  const round = opts.roundMinutes * MINUTE_MS
  const picked = new Set(opts.picked)
  const outside = outsideRange(existing.map(toSpan), steps, round)
  const ranges = joinRanges([
    ...outside.ranges,
    ...steps
      .filter((s) => picked.has(s.minutes))
      .map((s) => ({ first: s.at, last: s.at + STEP_REACH_MS })),
  ])
  const wanted = [
    ...ranges.flatMap((r) => splitLong({ start: r.first, end: r.last + round })),
    ...outside.short,
  ]
    // The API refuses windows that are already over.
    .filter((s) => s.end > now.getTime())
    .sort((a, b) => a.start - b.start)
  const current = existing
    .map((w) => ({ id: w.id, ...toSpan(w) }))
    .sort((a, b) => a.start - b.start)

  // Keep exact matches as they are.
  const same = (a: Span, b: Span) => a.start === b.start && a.end === b.end
  const unmatched = current.filter((w) => !wanted.some((x) => same(x, w)))
  const toMake = wanted.filter((x) => !current.some((w) => same(x, w)))

  const ops: WindowOp[] = toMake.map((x, i) => {
    const times = {
      startAt: new Date(x.start).toISOString(),
      endAt: new Date(x.end).toISOString(),
    }
    const reuse = unmatched[i]
    return reuse ? { kind: 'update', id: reuse.id, ...times } : { kind: 'create', ...times }
  })
  // Deletes first, so a shrinking day never briefly overlaps itself.
  return [
    ...unmatched.slice(toMake.length).map((w): WindowOp => ({ kind: 'delete', id: w.id })),
    ...ops,
  ]
}
