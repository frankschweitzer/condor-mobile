import {
  ALL_SLOTS,
  coveredSlots,
  mergeSpans,
  planDay,
  slotsToSpans,
  spanOnDate,
  startsOn,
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

describe('slots', () => {
  it('shows 6:00 AM to 4:30 PM every 30 minutes', () => {
    expect(ALL_SLOTS[0]).toBe(360)
    expect(ALL_SLOTS.at(-1)).toBe(990)
    expect(ALL_SLOTS).toHaveLength(22)
  })

  it('maps runs of start times to windows that cover the round', () => {
    expect(slotsToSpans([420, 360, 390, 600], 240)).toEqual([
      { start: 360, end: 420 + 240 },
      { start: 600, end: 840 },
    ])
    expect(slotsToSpans([], 240)).toEqual([])
  })

  it('reads a start time as open only when the whole round is covered', () => {
    const spans = [{ start: 360, end: 660 }] // 6:00–11:00, 4-hour round
    expect(coveredSlots(spans, 240)).toEqual([360, 390, 420])
    // Touching windows join up.
    expect(
      mergeSpans([
        { start: 360, end: 480 },
        { start: 480, end: 600 },
      ]),
    ).toEqual([{ start: 360, end: 600 }])
  })

  it('round-trips picked start times through windows', () => {
    const picked = [360, 390, 420, 720]
    expect(coveredSlots(slotsToSpans(picked, 240), 240)).toEqual(picked)
  })

  it('clips occurrences to the club-local day', () => {
    const occ = { startAt: '2026-12-06T11:00:00Z', endAt: '2026-12-06T15:00:00Z' }
    expect(spanOnDate(occ, dec6, NY)).toEqual({ start: 360, end: 600 })
    expect(spanOnDate(occ, addDays(dec6, 1), NY)).toBeNull()
    expect(startsOn(occ.startAt, dec6, NY)).toBe(true)
  })
})

describe('planDay', () => {
  const base = { date: dec6, timeZone: NY, roundMinutes: 240 }

  it('creates a window per run when the day is empty', () => {
    expect(planDay({ ...base, picked: [360, 390], existing: [] })).toEqual([
      { kind: 'create', startAt: '2026-12-06T11:00:00.000Z', endAt: '2026-12-06T15:30:00.000Z' },
    ])
  })

  it('keeps matching windows, patches changed ones and deletes the rest', () => {
    const keep = { id: 'keep', startAt: '2026-12-06T11:00:00Z', endAt: '2026-12-06T15:00:00Z' }
    const move = { id: 'move', startAt: '2026-12-06T17:00:00Z', endAt: '2026-12-06T21:00:00Z' }
    const drop = { id: 'drop', startAt: '2026-12-06T19:00:00Z', endAt: '2026-12-06T23:00:00Z' }
    const ops = planDay({ ...base, picked: [360, 780], existing: [keep, move, drop] })
    expect(ops).toEqual([
      { kind: 'delete', id: 'drop' },
      {
        kind: 'update',
        id: 'move',
        startAt: '2026-12-06T18:00:00.000Z',
        endAt: '2026-12-06T22:00:00.000Z',
      },
    ])
  })

  it('deletes everything on Clear', () => {
    const w = { id: 'w', startAt: '2026-12-06T11:00:00Z', endAt: '2026-12-06T15:00:00Z' }
    expect(planDay({ ...base, picked: [], existing: [w] })).toEqual([{ kind: 'delete', id: 'w' }])
  })
})

describe('zoned DST', () => {
  it('takes the earlier instant for a fall-back time', () => {
    const fallBack = { year: 2026, month: 11, day: 1 }
    expect(zonedInstant(fallBack, 60 + 30, NY).toISOString()).toBe('2026-11-01T05:30:00.000Z')
  })
})
