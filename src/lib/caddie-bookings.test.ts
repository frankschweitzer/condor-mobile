import { ApiError } from '@/api/errors'
import {
  bookingErrorMessage,
  caddiePushLink,
  checkInOpensAt,
  formatClubTime,
  formatDayLabel,
  formatRate,
  formatTimeLeft,
  isCheckInOpen,
  sortForTab,
  tabForStatus,
  type Booking,
} from './caddie-bookings'

const ID = '0b9c7a5e-3a52-4c1e-9f3c-2f1d1a6b7c8d'

describe('formatting', () => {
  it('formats the day and time in the club timezone', () => {
    // 2026-12-05 13:10 UTC is 8:10 AM in New York.
    expect(formatDayLabel('2026-12-05T13:10:00Z', 'America/New_York')).toBe('SATURDAY, DECEMBER 5')
    expect(formatClubTime('2026-12-05T13:10:00Z', 'America/New_York')).toBe('8:10 AM')
  })

  it('formats the rate', () => {
    expect(formatRate(8500)).toBe('$85')
    expect(formatRate(8550)).toBe('$85.50')
    expect(formatRate(null)).toBeNull()
  })

  it('counts down to expires_at', () => {
    const now = Date.parse('2026-12-05T12:00:00Z')
    expect(formatTimeLeft('2026-12-05T12:04:09Z', now)).toBe('4:09')
    expect(formatTimeLeft('2026-12-05T13:05:00Z', now)).toBe('1h 05m')
    expect(formatTimeLeft('2026-12-05T12:00:00Z', now)).toBeNull()
    expect(formatTimeLeft(null, now)).toBeNull()
  })
})

describe('check-in window', () => {
  const booking = { teeTime: '2026-12-05T13:10:00Z' }

  it('opens 60 minutes before tee time', () => {
    expect(checkInOpensAt(booking).toISOString()).toBe('2026-12-05T12:10:00.000Z')
    expect(isCheckInOpen(booking, Date.parse('2026-12-05T12:09:59Z'))).toBe(false)
    expect(isCheckInOpen(booking, Date.parse('2026-12-05T12:10:00Z'))).toBe(true)
  })
})

describe('tabs', () => {
  it('puts each status on a tab', () => {
    expect(tabForStatus('requested')).toBe('requests')
    expect(tabForStatus('confirmed')).toBe('upcoming')
    expect(tabForStatus('checked_in')).toBe('upcoming')
    expect(tabForStatus('completed')).toBe('past')
    expect(tabForStatus('declined')).toBe('past')
  })

  it('sorts upcoming soonest first and past latest first', () => {
    const a = { teeTime: '2026-12-05T13:00:00Z' } as Booking
    const b = { teeTime: '2026-12-06T13:00:00Z' } as Booking
    expect(sortForTab('upcoming', [b, a])).toEqual([a, b])
    expect(sortForTab('past', [a, b])).toEqual([b, a])
  })
})

describe('bookingErrorMessage', () => {
  it('explains check_in_not_open', () => {
    const error = new ApiError(409, { error: { code: 'check_in_not_open', message: 'x' } })
    expect(bookingErrorMessage(error)).toMatch(/opens 60 minutes before tee time/)
  })

  it('falls back to a generic message', () => {
    expect(bookingErrorMessage(new Error('offline'))).toMatch(/Something went wrong/)
  })
})

describe('caddiePushLink', () => {
  it('opens the booking for a new request or assignment', () => {
    expect(caddiePushLink({ type: 'booking.requested', bookingId: ID, status: 'requested' })).toBe(
      `/caddie/bookings/${ID}`,
    )
    expect(caddiePushLink({ type: 'booking.assigned', bookingId: ID })).toBe(
      `/caddie/bookings/${ID}`,
    )
  })

  it('ignores golfer pushes and bad data', () => {
    expect(caddiePushLink({ type: 'booking.accepted', bookingId: ID })).toBeNull()
    expect(caddiePushLink({ type: 'booking.requested', bookingId: '../x' })).toBeNull()
    expect(caddiePushLink(undefined)).toBeNull()
  })
})
