import {
  coveredSteps,
  daySteps,
  type EditableWindow,
  isPastStep,
  mergeSpans,
  planDay,
  toSpan,
  startsOn,
  type WindowOp,
} from './slots'
import {
  addDays,
  clockTime,
  dateKey,
  longDate,
  startOfWeek,
  zonedDate,
  zonedInstant,
  zonedMinutes,
} from './zoned'

const NY = 'America/New_York'
const dec6 = { year: 2026, month: 12, day: 6 }

describe('zoned', () => {
  it('turns club-local wall-clock times into instants', () => {
    expect(zonedInstant(dec6, 6 * 60, NY).toISOString()).toBe('2026-12-06T11:00:00.000Z')
    expect(zonedInstant(dec6, 6 * 60, 'Europe/London').toISOString()).toBe(
      '2026-12-06T06:00:00.000Z',
    )
    // Summer time.
    expect(zonedInstant({ year: 2027, month: 7, day: 4 }, 7 * 60, NY).toISOString()).toBe(
      '2027-07-04T11:00:00.000Z',
    )
  })

  it('moves a spring-forward gap time forward, like condor-api', () => {
    const springForward = { year: 2027, month: 3, day: 14 }
    expect(zonedInstant(springForward, 2 * 60 + 30, NY).toISOString()).toBe(
      '2027-03-14T07:30:00.000Z',
    )
  })

  it('reads dates and minutes back in the club timezone', () => {
    const at = new Date('2026-12-07T03:30:00Z') // 10:30 PM on Dec 6 in New York
    expect(zonedDate(at, NY)).toEqual(dec6)
    expect(zonedMinutes(at, NY)).toBe(22 * 60 + 30)
  })

  it('does calendar math and formatting', () => {
    expect(startOfWeek({ year: 2026, month: 12, day: 10 })).toEqual(dec6)
    expect(dateKey(addDays(dec6, 26))).toBe('2027-01-01')
    expect(longDate(dec6)).toBe('Sunday, December 6')
    expect(clockTime(6 * 60)).toBe('6:00 AM')
    expect(clockTime(12 * 60 + 30)).toBe('12:30 PM')
  })
})

/** Dec 6 2026 in New York (UTC-5): "7:30" → the instant. */
const at = (time: string, date = dec6) => {
  const [h, m] = time.split(':').map(Number)
  return zonedInstant(date, h! * 60 + m!, NY).toISOString()
}
const win = (id: string, from: string, to: string): EditableWindow => ({
  id,
  startAt: at(from),
  endAt: at(to),
})
const HOUR = 60
const ROUND = 4 * HOUR
/** A new club's hours: 8:00 AM to 4:00 PM. */
const HOURS = { firstTeeMinutes: 8 * HOUR, lastTeeMinutes: 16 * HOUR }
const LONG_BEFORE = new Date('2026-12-01T00:00:00Z')

const steps = daySteps(dec6, NY, HOURS)
const plan = (picked: number[], existing: EditableWindow[] = [], over = {}) =>
  planDay({ steps, roundMinutes: ROUND, picked, existing, now: LONG_BEFORE, ...over })

/** The day's windows after the API runs the ops. */
function apply(existing: EditableWindow[], ops: WindowOp[]) {
  const byId = new Map(existing.map((w) => [w.id, w]))
  ops.forEach((op, i) => {
    if (op.kind === 'delete') byId.delete(op.id)
    else {
      const id = op.kind === 'update' ? op.id : `new-${i}`
      byId.set(id, { id, startAt: op.startAt, endAt: op.endAt })
    }
  })
  return [...byId.values()]
}

/** condor-api's rule: do the joined windows cover [T, T + round)? */
function bookable(windows: EditableWindow[], teeTime: string, round = ROUND) {
  const start = Date.parse(teeTime)
  return mergeSpans(windows.map(toSpan)).some(
    (s) => s.start <= start && start + round * 60_000 <= s.end,
  )
}
const readBack = (windows: EditableWindow[], shown = steps) =>
  coveredSteps(windows.map(toSpan), shown, ROUND)

describe('daySteps', () => {
  const minutes = (firstTeeMinutes: number, lastTeeMinutes: number, date = dec6) =>
    daySteps(date, NY, { firstTeeMinutes, lastTeeMinutes }).map((s) => s.minutes)

  it('runs every half hour from the first tee through the last', () => {
    expect(steps).toHaveLength(17)
    expect(steps[0]).toEqual({ minutes: 480, at: Date.parse('2026-12-06T13:00:00Z') })
    expect(steps.at(-1)?.minutes).toBe(960)
  })

  it('rounds the first tee down, and includes the step the last tee is in', () => {
    expect(minutes(7 * HOUR + 40, 9 * HOUR + 10)).toEqual([450, 480, 510, 540])
    expect(minutes(7 * HOUR + 10, 7 * HOUR + 20)).toEqual([420])
  })

  it('leaves out steps skipped when the clocks go forward', () => {
    expect(minutes(60, 210, { year: 2027, month: 3, day: 14 })).toEqual([60, 90, 180, 210])
  })

  it('is past once the last tee time it covers is', () => {
    expect(isPastStep(steps[0]!, new Date(at('8:28')))).toBe(false)
    expect(isPastStep(steps[0]!, new Date(at('8:29')))).toBe(true)
  })
})

describe('half-hour coverage', () => {
  it('makes every tee time up to the next step bookable, and no more', () => {
    const saved = apply([], plan([9 * HOUR]))
    for (const t of ['9:00', '9:10', '9:20', '9:29']) expect(bookable(saved, at(t))).toBe(true)
    expect(bookable(saved, at('8:50'))).toBe(false)
    expect(bookable(saved, at('9:30'))).toBe(false)
  })

  it('reads back exactly what was picked', () => {
    expect(readBack(apply([], plan([9 * HOUR])))).toEqual([9 * HOUR])
    const picked = [480, 510, 540, 960]
    expect(readBack(apply([], plan(picked)))).toEqual(picked)
    expect(readBack(apply([], plan([])))).toEqual([])
  })

  it('makes one window per run of steps', () => {
    expect(plan([540, 480, 510, 900])).toEqual([
      { kind: 'create', startAt: at('8:00'), endAt: at('13:29') },
      { kind: 'create', startAt: at('15:00'), endAt: at('19:29') },
    ])
  })

  it('still reads windows saved before, and widens them on the next save', () => {
    // 8:00 and 8:30 picked when a window ended at the last start + round.
    const old = [win('old', '8:00', '12:30')]
    expect(readBack(old)).toEqual([480, 510])
    expect(bookable(old, at('8:40'))).toBe(false)

    const saved = apply(old, plan([480, 510, 900], old))
    expect(readBack(saved)).toEqual([480, 510, 900])
    expect(bookable(saved, at('8:40'))).toBe(true)
  })

  it('covers a late step past midnight', () => {
    const late = daySteps(dec6, NY, { firstTeeMinutes: 22 * HOUR, lastTeeMinutes: 23 * HOUR + 50 })
    const saved = apply([], plan([23 * HOUR + 30], [], { steps: late }))
    expect(readBack(saved, late)).toEqual([23 * HOUR + 30])
    expect(bookable(saved, at('23:50'))).toBe(true)
  })

  it('covers the real length of a round when the clocks change', () => {
    for (const date of [
      { year: 2027, month: 3, day: 14 },
      { year: 2027, month: 11, day: 7 },
    ]) {
      const night = daySteps(date, NY, { firstTeeMinutes: 0, lastTeeMinutes: 300 })
      const saved = apply([], plan([0], [], { steps: night }))
      expect(readBack(saved, night)).toEqual([0])
      expect(bookable(saved, at('0:20', date))).toBe(true)
    }
  })

  it('keeps windows within the API’s 24 hours, all starting on the day', () => {
    const allDay = daySteps(dec6, NY, { firstTeeMinutes: 0, lastTeeMinutes: 1439 })
    const picked = allDay.map((s) => s.minutes)
    const saved = apply([], plan(picked, [], { steps: allDay }))
    for (const w of saved) {
      const { start, end } = toSpan(w)
      expect(end - start).toBeLessThanOrEqual(24 * 3_600_000)
      expect(startsOn(w.startAt, dec6, NY)).toBe(true)
    }
    expect(readBack(saved, allDay)).toEqual(picked)
    // Saving again changes nothing.
    expect(plan(picked, saved, { steps: allDay })).toEqual([])
  })
})

describe('planDay', () => {
  it('keeps matching windows, patches changed ones and deletes the rest', () => {
    const keep = win('keep', '8:00', '12:29')
    const move = win('move', '14:00', '18:00')
    const drop = win('drop', '15:00', '19:00')
    expect(plan([480, 13 * HOUR], [keep, move, drop])).toEqual([
      { kind: 'delete', id: 'drop' },
      { kind: 'update', id: 'move', startAt: at('13:00'), endAt: at('17:29') },
    ])
  })

  it('deletes everything on Clear', () => {
    expect(plan([], [win('w', '8:00', '12:29')])).toEqual([{ kind: 'delete', id: 'w' }])
  })
})

describe('availability outside the steps shown', () => {
  it('leaves windows out there alone', () => {
    // 6:00 before the first tee, 5:00 PM after the last, and one too short for a round.
    const outside = [
      win('early', '6:00', '10:00'),
      win('late', '17:00', '21:00'),
      win('short', '22:00', '23:00'),
    ]
    expect(readBack(outside)).toEqual([])
    expect(plan([], outside)).toEqual([])
    expect(plan([12 * HOUR], outside)).toEqual([
      { kind: 'create', startAt: at('12:00'), endAt: at('16:29') },
    ])
  })

  it('keeps the outside part of a window that crosses the range', () => {
    // 6:00 AM to 5:00 PM, saved when the club's hours were longer.
    const old = [win('old', '6:00', '21:00')]
    expect(readBack(old)).toEqual(steps.map((s) => s.minutes))

    // Clear.
    const cleared = apply(old, plan([], old))
    expect(readBack(cleared)).toEqual([])
    for (const t of ['6:00', '7:00', '7:59', '16:30', '17:00']) {
      expect(bookable(cleared, at(t))).toBe(true)
    }
    for (const t of ['8:00', '12:00', '16:00']) expect(bookable(cleared, at(t))).toBe(false)

    // Dropping one step in the middle keeps both ends too.
    const picked = [480, 510, 960]
    const some = apply(old, plan(picked, old))
    expect(readBack(some)).toEqual(picked)
    for (const t of ['6:00', '7:50', '8:50', '16:10', '17:00']) {
      expect(bookable(some, at(t))).toBe(true)
    }
  })

  it('does not shrink a saved window when every step stays picked', () => {
    const old = [win('old', '6:00', '21:00')]
    expect(plan([...steps.map((s) => s.minutes)], old)).toEqual([])
  })

  it('does not send the API a part that is already over', () => {
    const old = [win('old', '6:00', '13:00')]
    expect(plan([13 * HOUR], old, { now: new Date(at('12:30')) })).toEqual([
      { kind: 'update', id: 'old', startAt: at('13:00'), endAt: at('17:29') },
    ])
  })
})

describe('zoned DST', () => {
  it('takes the earlier instant for a fall-back time', () => {
    const fallBack = { year: 2026, month: 11, day: 1 }
    expect(zonedInstant(fallBack, 60 + 30, NY).toISOString()).toBe('2026-11-01T05:30:00.000Z')
    // East of UTC as well.
    const london = { year: 2027, month: 10, day: 31 }
    expect(zonedInstant(london, 60 + 30, 'Europe/London').toISOString()).toBe(
      '2027-10-31T00:30:00.000Z',
    )
  })
})
