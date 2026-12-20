// Caddie Bookings tab (MOB-5) with a fake API.
import { QueryClientProvider } from '@tanstack/react-query'
import { Slot } from 'expo-router'
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { Alert } from 'react-native'

import { api } from '@/api'
import BookingDetail from '@/app/caddie/bookings/[id]'
import BookingsLayout from '@/app/caddie/bookings/_layout'
import Bookings from '@/app/caddie/bookings/index'
import type { Booking, BookingStatus } from '@/lib/caddie-bookings'
import { apiResult, testQueryClient } from '@/testing/auth'

jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }))
jest.mock('firebase/auth', () => ({ onAuthStateChanged: jest.fn(), signOut: jest.fn() }))
jest.mock('@/api', () => ({ api: { GET: jest.fn(), POST: jest.fn() } }))
jest.mock('@expo/vector-icons/Feather', () => 'Feather')

const MIN = 60_000
const ID = '0b9c7a5e-3a52-4c1e-9f3c-2f1d1a6b7c8d'

function booking(status: BookingStatus, overrides: Partial<Booking> = {}): Booking {
  const teeTime = new Date(Date.now() + 2 * 24 * 60 * MIN).toISOString()
  return {
    id: ID,
    clubId: 'club-1',
    golferId: 'golfer-1',
    caddieId: 'caddie-1',
    teeTime,
    endsAt: teeTime,
    players: 1,
    status,
    suggestedRateCents: 8500,
    notes: null,
    expiresAt: null,
    createdAt: teeTime,
    updatedAt: teeTime,
    club: {
      id: 'club-1',
      name: 'Bethesda Country Club',
      timezone: 'America/New_York',
      logoUrl: null,
    },
    caddie: {
      id: 'caddie-1',
      name: 'Sam Reed',
      photoUrl: null,
      age: null,
      handicap: null,
      trainedAt: null,
    },
    golfer: { id: 'golfer-1', name: 'Mr. Whitaker', photoUrl: null },
    ...overrides,
  }
}

const page = (items: Booking[]) => ({ items, page: { limit: 100, offset: 0, nextOffset: null } })

/** GET /caddies/me/bookings?status= answers from `bookings`; GET /bookings/{id} finds one. */
function apiHas(bookings: Booking[]) {
  jest.mocked(api.GET).mockImplementation(((path: string, init: { params: any }) => {
    if (path === '/caddies/me/bookings') {
      const status = init.params.query.status
      return apiResult(200, page(bookings.filter((b) => b.status === status)))
    }
    if (path === '/bookings/{id}') {
      const found = bookings.find((b) => b.id === init.params.path.id)
      return found
        ? apiResult(200, found)
        : apiResult(404, { error: { code: 'booking_not_found', message: 'Not found' } })
    }
    return apiResult(404)
  }) as never)
}

function Root() {
  const client = testQueryClient()
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  )
}

function renderBookings(initialUrl = '/caddie/bookings') {
  return renderRouter(
    {
      _layout: Root,
      'caddie/bookings/_layout': BookingsLayout,
      'caddie/bookings/index': Bookings,
      'caddie/bookings/[id]': BookingDetail,
    },
    { initialUrl },
  )
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('Requests', () => {
  it('lists a request with a countdown, and accepts it', async () => {
    const request = booking('requested', {
      expiresAt: new Date(Date.now() + 10 * MIN).toISOString(),
    })
    apiHas([request])
    jest.mocked(api.POST).mockImplementation((() => {
      apiHas([{ ...request, status: 'confirmed' }])
      return apiResult(200, { ...request, status: 'confirmed' })
    }) as never)

    await renderBookings()

    expect(await screen.findByText('Mr. Whitaker')).toBeTruthy()
    expect(screen.getByText('Bethesda Country Club')).toBeTruthy()
    expect(screen.getByText('$85')).toBeTruthy()
    expect(screen.getByText(/Respond within (9|10):\d\d/)).toBeTruthy()
    expect(api.GET).toHaveBeenCalledWith('/caddies/me/bookings', {
      params: { query: { status: 'requested', limit: 100 } },
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Accept' }))

    expect(api.POST).toHaveBeenCalledWith('/bookings/{id}/accept', {
      params: { path: { id: ID } },
    })
    // The list refetches and the accepted request leaves Requests.
    expect(await screen.findByText('No requests right now')).toBeTruthy()
  })

  it('asks before declining', async () => {
    apiHas([booking('requested')])
    jest.mocked(api.POST).mockImplementation((() => apiResult(200, booking('declined'))) as never)
    const alert = jest.spyOn(Alert, 'alert')

    await renderBookings()
    await fireEvent.press(await screen.findByRole('button', { name: 'Decline' }))

    expect(api.POST).not.toHaveBeenCalled()
    const buttons = alert.mock.calls[0]![2]!
    buttons.find((b) => b.text === 'Decline')!.onPress!()
    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith('/bookings/{id}/decline', {
        params: { path: { id: ID } },
      }),
    )
  })

  it('disables Accept once the request has expired', async () => {
    apiHas([booking('requested', { expiresAt: new Date(Date.now() - MIN).toISOString() })])
    await renderBookings()
    expect(await screen.findByText('This request has expired.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Accept' })).toBeDisabled()
  })

  it('never offers Cancel round or Report member no-show', async () => {
    apiHas([booking('requested')])
    await renderBookings()
    await screen.findByText('Mr. Whitaker')
    expect(screen.queryByText(/Cancel round/)).toBeNull()
    expect(screen.queryByText(/no-show/i)).toBeNull()
  })
})

describe('Upcoming', () => {
  it('keeps Check in closed until 60 minutes before tee time', async () => {
    apiHas([booking('confirmed')])
    await renderBookings('/caddie/bookings?tab=upcoming')
    expect(await screen.findByText(/Check-in opens at/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Check in' })).toBeDisabled()
  })

  it('checks in, with a friendly message for check_in_not_open', async () => {
    apiHas([booking('confirmed', { teeTime: new Date(Date.now() + 30 * MIN).toISOString() })])
    jest
      .mocked(api.POST)
      .mockImplementation((() =>
        apiResult(409, { error: { code: 'check_in_not_open', message: 'Not yet' } })) as never)

    await renderBookings('/caddie/bookings?tab=upcoming')
    await fireEvent.press(await screen.findByRole('button', { name: 'Check in' }))

    expect(api.POST).toHaveBeenCalledWith('/bookings/{id}/check-in', {
      params: { path: { id: ID } },
    })
    expect(await screen.findByText(/Check-in isn’t open yet/)).toBeTruthy()
  })

  it('marks a checked-in round complete', async () => {
    apiHas([booking('checked_in')])
    jest.mocked(api.POST).mockImplementation((() => apiResult(200, booking('completed'))) as never)
    const alert = jest.spyOn(Alert, 'alert')

    await renderBookings('/caddie/bookings?tab=upcoming')
    await fireEvent.press(await screen.findByRole('button', { name: 'Mark complete' }))
    alert.mock.calls[0]![2]!.find((b) => b.text === 'Mark complete')!.onPress!()

    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith('/bookings/{id}/complete', {
        params: { path: { id: ID } },
      }),
    )
  })

  it('shows an empty state', async () => {
    apiHas([])
    await renderBookings('/caddie/bookings?tab=upcoming')
    expect(await screen.findByText('No upcoming rounds')).toBeTruthy()
  })
})

describe('Past and reviews', () => {
  it('opens a completed round and reviews the golfer', async () => {
    apiHas([booking('completed')])
    jest
      .mocked(api.POST)
      .mockImplementation((() =>
        apiResult(201, { id: 'r1', bookingId: ID, author: 'caddie', rating: 4 })) as never)

    await renderBookings('/caddie/bookings?tab=past')
    await fireEvent.press(await screen.findByRole('button', { name: 'Review golfer' }))

    expect(await screen.findByText('Review Mr. Whitaker')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Submit review' })).toBeDisabled()
    await fireEvent.press(screen.getByRole('radio', { name: '4 stars' }))
    await fireEvent.changeText(screen.getByLabelText('Comment (optional)'), '  Great pace  ')
    await fireEvent.press(screen.getByRole('button', { name: 'Submit review' }))

    expect(api.POST).toHaveBeenCalledWith('/bookings/{id}/reviews', {
      params: { path: { id: ID } },
      body: { rating: 4, comment: 'Great pace' },
    })
    expect(await screen.findByText('Thanks for your review')).toBeTruthy()
  })

  it('treats review_exists as already reviewed', async () => {
    apiHas([booking('completed')])
    jest
      .mocked(api.POST)
      .mockImplementation((() =>
        apiResult(409, { error: { code: 'review_exists', message: 'Exists' } })) as never)

    await renderBookings(`/caddie/bookings/${ID}`)
    await fireEvent.press(await screen.findByRole('radio', { name: '5 stars' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Submit review' }))

    expect(await screen.findByText('Thanks for your review')).toBeTruthy()
  })
})

describe('errors and deep links', () => {
  it('shows an error with Try again', async () => {
    jest.mocked(api.GET).mockImplementation((() => apiResult(500)) as never)
    await renderBookings()
    expect(await screen.findByText('Can’t load your bookings')).toBeTruthy()

    apiHas([booking('requested')])
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Mr. Whitaker')).toBeTruthy()
  })

  it('opens a request straight from its link (push)', async () => {
    apiHas([booking('requested', { expiresAt: new Date(Date.now() + 5 * MIN).toISOString() })])
    await renderBookings(`/caddie/bookings/${ID}`)
    expect(await screen.findByText('Mr. Whitaker')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Accept' })).toBeTruthy()
    expect(api.GET).toHaveBeenCalledWith('/bookings/{id}', { params: { path: { id: ID } } })
  })

  it('says when a linked booking is gone', async () => {
    apiHas([])
    await renderBookings(`/caddie/bookings/${ID}`)
    expect(await screen.findByText('Booking not found')).toBeTruthy()
  })
})
