import { addDays, dayOptions, formatMinutes, localDate, teeSlots, zonedInstant } from './tee-times'

const NY = 'America/New_York'

describe('zonedInstant', () => {
  it('turns club-local wall time into an instant (EST and EDT)', () => {
    expect(zonedInstant('2027-01-15', 8 * 60 + 10, NY).toISOString()).toBe(
      '2027-01-15T13:10:00.000Z',
    )
    expect(zonedInstant('2027-07-04', 7 * 60, NY).toISOString()).toBe('2027-07-04T11:00:00.000Z')
  })

  it('handles the day after a DST change', () => {
    // DST starts 2027-03-14 in New York.
    expect(zonedInstant('2027-03-14', 9 * 60, NY).toISOString()).toBe('2027-03-14T13:00:00.000Z')
    expect(zonedInstant('2027-03-13', 9 * 60, NY).toISOString()).toBe('2027-03-13T14:00:00.000Z')
  })

  it('works east of UTC', () => {
    expect(zonedInstant('2027-06-01', 6 * 60, 'Europe/London').toISOString()).toBe(
      '2027-06-01T05:00:00.000Z',
    )
  })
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
  it('offers every half hour from 6 AM to 5 PM on a future day', () => {
    const slots = teeSlots('2027-03-06', new Date('2027-03-05T15:00:00Z'), NY)
    expect(slots[0]).toEqual({ minutes: 360, label: '6:00 AM' })
    expect(slots.at(-1)).toEqual({ minutes: 1020, label: '5:00 PM' })
    expect(slots).toHaveLength(23)
  })

  it('drops tee times already past today', () => {
    // 10:05 in New York.
    const slots = teeSlots('2027-03-05', new Date('2027-03-05T15:05:00Z'), NY)
    expect(slots[0]?.label).toBe('10:30 AM')
  })

  it('has none left late in the day', () => {
    expect(teeSlots('2027-03-05', new Date('2027-03-05T23:00:00Z'), NY)).toEqual([])
  })

  it('formats noon and midnight', () => {
    expect(formatMinutes(12 * 60)).toBe('12:00 PM')
    expect(formatMinutes(0)).toBe('12:00 AM')
  })
})
