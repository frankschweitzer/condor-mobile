import { ApiError } from '@/api/errors'
import { actionErrorMessage, allowedActions, splitRounds, type Booking } from './bookings'
import { formatRate, formatTeeDay, formatTeeTime } from './format'

jest.mock('@/api', () => ({ api: {} }))

const NOW = Date.parse('2026-12-07T12:00:00Z')
const at = (iso: string, status: Booking['status']) => ({ teeTime: iso, status })

describe('allowedActions', () => {
  it('lets a member cancel a request or a confirmed round before the tee time', () => {
    expect(allowedActions(at('2026-12-08T15:00:00Z', 'requested'), NOW).cancel).toBe(true)
    const confirmed = allowedActions(at('2026-12-08T15:00:00Z', 'confirmed'), NOW)
    expect(confirmed).toMatchObject({ cancel: true, noShow: false })
  })

  it('swaps cancel for a no-show report once the tee time passes', () => {
    expect(allowedActions(at('2026-12-07T11:00:00Z', 'confirmed'), NOW)).toMatchObject({
      cancel: false,
      noShow: true,
    })
  })

  it('completes a checked-in round and reviews a completed one', () => {
    expect(allowedActions(at('2026-12-07T11:00:00Z', 'checked_in'), NOW).complete).toBe(true)
    expect(allowedActions(at('2026-12-07T11:00:00Z', 'completed'), NOW).review).toBe(true)
  })

  it('allows nothing on closed rounds', () => {
    for (const s of ['declined', 'cancelled', 'no_show'] as const) {
      expect(Object.values(allowedActions(at('2026-12-07T11:00:00Z', s), NOW))).not.toContain(true)
    }
  })
})

describe('splitRounds', () => {
  it('puts active rounds in Upcoming, soonest first', () => {
    const b = (id: string, teeTime: string, status: Booking['status']) =>
      ({ id, teeTime, status }) as Booking
    const { upcoming, past } = splitRounds([
      b('late', '2026-12-20T10:00:00Z', 'confirmed'),
      b('soon', '2026-12-10T10:00:00Z', 'requested'),
      b('old', '2026-12-01T10:00:00Z', 'completed'),
    ])
    expect(upcoming.map((x) => x.id)).toEqual(['soon', 'late'])
    expect(past.map((x) => x.id)).toEqual(['old'])
  })
})

describe('actionErrorMessage', () => {
  it('explains the API conflict codes', () => {
    const err = (code: string, details?: unknown) =>
      new ApiError(409, { error: { code, message: 'x', details } })
    expect(actionErrorMessage(err('tee_time_passed'))).toMatch(/can’t be cancelled/)
    expect(actionErrorMessage(err('tee_time_not_reached'))).toMatch(/once the tee time/)
    expect(actionErrorMessage(err('invalid_transition', { status: 'cancelled' }))).toMatch(
      /now cancelled/,
    )
    expect(actionErrorMessage(err('something_new'))).toMatch(/has changed/)
    expect(actionErrorMessage(new Error('offline'))).toMatch(/connection/)
  })
})

describe('format', () => {
  it('shows the tee time in the club’s time zone', () => {
    const iso = '2026-12-07T15:00:00Z'
    expect(formatTeeDay(iso, 'America/New_York')).toBe('MONDAY, DECEMBER 7')
    expect(formatTeeTime(iso, 'America/New_York')).toBe('10:00 AM')
    expect(formatTeeTime(iso, 'Not/AZone')).toMatch(/\d{1,2}:00 [AP]M/)
  })

  it('formats the rate', () => {
    expect(formatRate(9500)).toBe('$95')
    expect(formatRate(9550)).toBe('$95.50')
    expect(formatRate(null)).toBeNull()
  })
})
