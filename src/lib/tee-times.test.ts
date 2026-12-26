import { addDays, dayOptions, formatMinutes, groupByHour, localDate, teeSlots } from './tee-times'

const NY = 'America/New_York'

/** A new club's settings: 8:00 AM to 4:00 PM every 10 minutes. */
const DEFAULTS = { firstTeeMinutes: 480, lastTeeMinutes: 960, teeIntervalMinutes: 10 }
const club = (firstTeeMinutes: number, lastTeeMinutes: number, teeIntervalMinutes: number) => ({
  firstTeeMinutes,
  lastTeeMinutes,
  teeIntervalMinutes,
})

describe('days', () => {
  it('uses the club’s calendar day, not UTC', () => {
    // 02:00 UTC on Mar 7 is still Mar 6 in New York.
    expect(localDate(new Date('2027-03-07T02:00:00Z'), NY)).toBe('2027-03-06')
  })

  it('lists today then the following days with weekdays', () => {
    const days = dayOptions(new Date('2027-03-05T15:00:00Z'), NY, 4)
    expect(days).toEqual([
      { date: '2027-03-05', label: 'NOW', value: 'Today' },
      { date: '2027-03-06', label: 'SAT', value: '6' },
      { date: '2027-03-07', label: 'SUN', value: '7' },
      { date: '2027-03-08', label: 'MON', value: '8' },
    ])
  })

  it('adds days across months', () => {
    expect(addDays('2027-02-27', 3)).toBe('2027-03-02')
  })
})

describe('teeSlots', () => {
  const before = new Date('2027-03-01T15:00:00Z')

  it('runs from the first tee to the last tee on the club’s interval', () => {
    const slots = teeSlots('2027-03-06', before, NY, DEFAULTS)
    expect(slots).toHaveLength(49)
    expect(slots[0]).toEqual({
      minutes: 480,
      label: '8:00 AM',
      teeTime: '2027-03-06T13:00:00.000Z',
    })
    expect(slots[1]?.label).toBe('8:10 AM')
    expect(slots.at(-1)?.label).toBe('4:00 PM')
  })

  it('stops at the last slot before a last tee that is off the interval', () => {
    const slots = teeSlots('2027-03-06', before, NY, club(435, 500, 12))
    expect(slots.map((s) => s.label)).toEqual([
      '7:15 AM',
      '7:27 AM',
      '7:39 AM',
      '7:51 AM',
      '8:03 AM',
      '8:15 AM',
    ])
  })

  it('offers one time when the first and last tee are the same', () => {
    expect(teeSlots('2027-03-06', before, NY, club(600, 600, 10))).toHaveLength(1)
  })

  it('drops tee times already past today', () => {
    // 10:05 in New York.
    const slots = teeSlots('2027-03-05', new Date('2027-03-05T15:05:00Z'), NY, DEFAULTS)
    expect(slots[0]?.label).toBe('10:10 AM')
  })

  it('has none left late in the day', () => {
    expect(teeSlots('2027-03-05', new Date('2027-03-05T23:00:00Z'), NY, DEFAULTS)).toEqual([])
  })

  it('keeps the same wall-clock times across a DST change', () => {
    const at = (date: string, tz = NY) => teeSlots(date, before, tz, DEFAULTS)[0]?.teeTime
    expect(at('2027-03-13')).toBe('2027-03-13T13:00:00.000Z')
    expect(at('2027-03-14')).toBe('2027-03-14T12:00:00.000Z')
    expect(at('2027-06-01', 'Europe/London')).toBe('2027-06-01T07:00:00.000Z')
  })

  it('leaves out times skipped when the clocks go forward', () => {
    // 2:00 to 3:00 AM does not happen on 2027-03-14 in New York.
    const slots = teeSlots('2027-03-14', before, NY, club(60, 240, 30))
    expect(slots.map((s) => s.label)).toEqual([
      '1:00 AM',
      '1:30 AM',
      '3:00 AM',
      '3:30 AM',
      '4:00 AM',
    ])
    expect(slots[2]?.teeTime).toBe('2027-03-14T07:00:00.000Z')
  })

  it('offers a time that happens twice once, the first time', () => {
    const ny = teeSlots('2027-11-07', before, NY, club(60, 120, 30))
    expect(ny.map((s) => s.teeTime)).toEqual([
      '2027-11-07T05:00:00.000Z',
      '2027-11-07T05:30:00.000Z',
      '2027-11-07T07:00:00.000Z',
    ])
    const london = teeSlots('2027-10-31', before, 'Europe/London', club(90, 90, 10))
    expect(london[0]?.teeTime).toBe('2027-10-31T00:30:00.000Z')
  })

  it('formats noon and midnight', () => {
    expect(formatMinutes(12 * 60)).toBe('12:00 PM')
    expect(formatMinutes(0)).toBe('12:00 AM')
  })
})

it('groupByHour groups slots by the hour they start in', () => {
  const slots = teeSlots('2027-03-06', new Date('2027-03-01T15:00:00Z'), NY, club(690, 780, 20))
  expect(groupByHour(slots).map((h) => [h.label, h.slots.map((s) => s.label)])).toEqual([
    ['11 AM', ['11:30 AM', '11:50 AM']],
    ['12 PM', ['12:10 PM', '12:30 PM', '12:50 PM']],
  ])
})
