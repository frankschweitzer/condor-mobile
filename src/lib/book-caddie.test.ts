import { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@/api/errors'
import {
  bookingErrorMessage,
  buildNotes,
  cachedRateCents,
  firstName,
  nearbyTeeTimes,
  timeLeft,
} from './book-caddie'

jest.mock('@/api', () => ({ api: { POST: jest.fn() } }))
// Pulls in firebase/auth, through member-caddies.
jest.mock('./session', () => ({ useSession: jest.fn() }))

const NY = 'America/New_York'
// Friday 2027-03-05, 10:05 in New York.
const NOW = new Date('2027-03-05T15:05:00Z')

describe('nearbyTeeTimes', () => {
  // 8:00 AM to 4:05 PM every 10 minutes: the last slot is 4:00 PM.
  const club = { firstTeeMinutes: 480, lastTeeMinutes: 965, teeIntervalMinutes: 10 }

  it('starts at the picked time and offers the next slots', () => {
    expect(nearbyTeeTimes('2027-03-05T15:30:00.000Z', NOW, NY, club)).toEqual([
      '2027-03-05T15:30:00.000Z',
      '2027-03-05T15:40:00.000Z',
      '2027-03-05T15:50:00.000Z',
      '2027-03-05T16:00:00.000Z',
    ])
  })

  it('fills in with earlier slots at the end of the day', () => {
    // 3:50 PM.
    expect(nearbyTeeTimes('2027-03-06T20:50:00.000Z', NOW, NY, club)).toEqual([
      '2027-03-06T20:30:00.000Z',
      '2027-03-06T20:40:00.000Z',
      '2027-03-06T20:50:00.000Z',
      '2027-03-06T21:00:00.000Z',
    ])
  })

  it('never offers a slot that has passed', () => {
    const times = nearbyTeeTimes('2027-03-05T15:30:00.000Z', NOW, NY, club, 100)
    // 10:05 AM now.
    expect(times[0]).toBe('2027-03-05T15:10:00.000Z')
  })

  it('leaves out a passed time the club does not offer', () => {
    expect(nearbyTeeTimes('2027-03-06T15:15:00.000Z', NOW, NY, club, 2)).toEqual([
      '2027-03-06T15:20:00.000Z',
      '2027-03-06T15:30:00.000Z',
    ])
  })

  it('is empty for a bad time', () => {
    expect(nearbyTeeTimes('nope', NOW, NY, club)).toEqual([])
  })
})

describe('buildNotes', () => {
  it('joins chips and the free text', () => {
    expect(buildNotes(['Prefer to walk', 'Hosting guests'], '  Bag is blue ')).toBe(
      'Prefer to walk. Hosting guests. Bag is blue',
    )
  })

  it('is null when empty', () => {
    expect(buildNotes([], '   ')).toBeNull()
  })

  it('caps the length', () => {
    expect(buildNotes([], 'x'.repeat(1200))).toHaveLength(1000)
  })
})

it('firstName', () => {
  expect(firstName('Eleanor Whitfield')).toBe('Eleanor')
  expect(firstName('Cher')).toBe('Cher')
})

describe('bookingErrorMessage', () => {
  const err = (status: number, code: string) =>
    new ApiError(status, { error: { code, message: code } })

  it.each([
    [409, 'caddie_unavailable', 'Eleanor was just booked for that time'],
    [409, 'caddie_not_available', 'Eleanor isn’t available at that tee time'],
    [409, 'caddie_inactive', 'isn’t taking loops'],
    [409, 'caddie_daily_loop_cap', 'daily loop limit'],
    [422, 'caddie_not_on_roster', 'roster'],
    [422, 'tee_time_in_past', 'That tee time has passed'],
    [422, 'tee_time_not_offered', 'no longer offered. Pick another time'],
    [422, 'cannot_book_self', 'yourself'],
    [403, 'membership_required', 'approved membership'],
    [400, 'validation_failed', 'isn’t valid'],
    [409, 'something_new', 'can’t take this tee time'],
  ])('%i %s', (status, code, text) => {
    expect(bookingErrorMessage(err(status, code), 'Eleanor Whitfield')).toContain(text)
  })

  it('falls back for network errors', () => {
    expect(bookingErrorMessage(new TypeError('Network'), 'Eleanor')).toContain('connection')
  })
})

describe('timeLeft', () => {
  const at = Date.parse('2027-03-05T15:05:00Z')
  it('counts minutes up to expires_at', () => {
    expect(timeLeft('2027-03-05T15:35:00Z', at)).toBe('30 minutes')
    expect(timeLeft('2027-03-05T15:05:50Z', at)).toBe('less than a minute')
    expect(timeLeft('2027-03-05T15:06:00Z', at)).toBe('1 minute')
    expect(timeLeft('2027-03-05T18:05:00Z', at)).toBe('about 3 hours')
  })

  it('is null once it has passed', () => {
    expect(timeLeft('2027-03-05T15:00:00Z', at)).toBeNull()
  })
})

it('cachedRateCents reads an available-caddies page', () => {
  const qc = new QueryClient()
  qc.setQueryData(['available-caddies', 'club-1', 't'], {
    pages: [{ items: [{ id: 'c1', suggestedRateCents: 9500 }], page: {} }],
    pageParams: [0],
  })
  expect(cachedRateCents(qc, 'club-1', 'c1')).toBe(9500)
  expect(cachedRateCents(qc, 'club-1', 'c2')).toBeNull()
  expect(cachedRateCents(qc, 'club-2', 'c1')).toBeNull()
})
