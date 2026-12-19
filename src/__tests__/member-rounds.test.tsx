// Member My rounds, booking detail, actions and review, with a fake API.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Slot } from 'expo-router'
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { Alert, type AlertButton } from 'react-native'

import { api } from '@/api'
import MyRoundsStack from '@/app/member/my-rounds/_layout'
import BookingDetail from '@/app/member/my-rounds/[id]'
import MyRounds from '@/app/member/my-rounds/index'
import { apiResult } from '@/testing/auth'

jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }))
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(() => () => {}),
  signOut: jest.fn(),
}))
jest.mock('@/api', () => ({ api: { GET: jest.fn(), POST: jest.fn(), PATCH: jest.fn() } }))
jest.mock('@expo/vector-icons/Feather', () => 'Feather')

const DAY = 24 * 60 * 60 * 1000

function booking(overrides: Record<string, unknown> = {}) {
  return {
    id: 'b1',
    clubId: 'club1',
    golferId: 'g1',
    caddieId: 'c1',
    teeTime: new Date(Date.now() + 2 * DAY).toISOString(),
    endsAt: new Date(Date.now() + 2 * DAY + 5 * 3600_000).toISOString(),
    players: 2,
    status: 'confirmed',
    suggestedRateCents: 9500,
    notes: null,
    expiresAt: null,
    createdAt: '',
    updatedAt: '',
    club: {
      id: 'club1',
      name: 'Bethesda Country Club',
      timezone: 'America/New_York',
      logoUrl: null,
    },
    caddie: { id: 'c1', name: 'Eleanor Whitfield', photoUrl: null },
    golfer: { id: 'g1', name: 'R. Ashby', photoUrl: null },
    ...overrides,
  }
}

const page = (items: unknown[]) => ({ items, page: { limit: 50, offset: 0, nextOffset: null } })

type Handler = (path: string, init?: unknown) => ReturnType<typeof apiResult>

function apiGet(handler: Handler) {
  jest
    .mocked(api.GET)
    .mockImplementation(((path: string, init?: unknown) => handler(path, init)) as never)
}
function apiPost(handler: Handler) {
  jest
    .mocked(api.POST)
    .mockImplementation(((path: string, init?: unknown) => handler(path, init)) as never)
}

// One client per test, without garbage-collection timers that outlive it.
let client: QueryClient
function Root() {
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  )
}

function renderRounds(initialUrl = '/member/my-rounds') {
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  })
  return renderRouter(
    {
      _layout: Root,
      'member/my-rounds/_layout': MyRoundsStack,
      'member/my-rounds/index': MyRounds,
      'member/my-rounds/[id]': BookingDetail,
    },
    { initialUrl },
  )
}

/** Presses the confirming button of the Alert the last action opened. */
async function confirmAlert(label: string) {
  const buttons = jest.mocked(Alert.alert).mock.calls.at(-1)?.[2] as AlertButton[]
  await act(async () => buttons.find((b) => b.text === label)?.onPress?.())
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(Alert, 'alert').mockImplementation(() => {})
})

describe('My rounds', () => {
  it('splits rounds into Upcoming and Past', async () => {
    const upcoming = booking()
    const past = booking({
      id: 'b2',
      status: 'completed',
      teeTime: new Date(Date.now() - 3 * DAY).toISOString(),
      caddie: { id: 'c2', name: 'Thomas Reed', photoUrl: null },
    })
    apiGet(() => apiResult(200, page([upcoming, past])))
    await renderRounds()

    expect(await screen.findByText('Eleanor Whitfield')).toBeTruthy()
    expect(screen.getByText('$95')).toBeTruthy()
    expect(screen.getByText('Bethesda Country Club')).toBeTruthy()
    expect(screen.queryByText('Thomas Reed')).toBeNull()

    await fireEvent.press(screen.getByRole('tab', { name: 'Past' }))
    expect(await screen.findByText('Thomas Reed')).toBeTruthy()
    expect(screen.queryByText('Eleanor Whitfield')).toBeNull()
    expect(api.GET).toHaveBeenCalledWith('/golfers/me/bookings', {
      params: { query: { limit: 50, offset: 0 } },
    })
  })

  it('shows an empty state', async () => {
    apiGet(() => apiResult(200, page([])))
    await renderRounds()
    expect(await screen.findByText('No upcoming rounds')).toBeTruthy()
  })

  it('shows an error with a retry', async () => {
    apiGet(() => apiResult(500, { error: { code: 'internal', message: 'boom' } }))
    await renderRounds()
    expect(await screen.findByText(/Couldn’t load your rounds/)).toBeTruthy()

    apiGet(() => apiResult(200, page([booking()])))
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Eleanor Whitfield')).toBeTruthy()
  })

  it('opens a round', async () => {
    apiGet((path) => apiResult(200, path === '/bookings/{id}' ? booking() : page([booking()])))
    await renderRounds()
    await fireEvent.press(await screen.findByRole('button', { name: /Eleanor Whitfield/ }))
    expect(await screen.findByText('CONFIRMED')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Cancel round' })).toBeTruthy()
  })
})

describe('booking detail', () => {
  it('cancels a round and refreshes the list', async () => {
    apiGet((path) => apiResult(200, path === '/bookings/{id}' ? booking() : page([booking()])))
    apiPost(() => apiResult(200, booking({ status: 'cancelled' })))
    await renderRounds('/member/my-rounds/b1')

    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel round' }))
    expect(Alert.alert).toHaveBeenCalledWith(
      'Cancel this round?',
      expect.any(String),
      expect.any(Array),
    )
    await confirmAlert('Cancel round')

    expect(api.POST).toHaveBeenCalledWith('/bookings/{id}/cancel', {
      params: { path: { id: 'b1' } },
    })
    expect(await screen.findByText('CANCELLED')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Cancel round' })).toBeNull()
  })

  it('explains a 409 and shows the latest state', async () => {
    let status = 'confirmed'
    apiGet(() => apiResult(200, booking({ status })))
    apiPost(() => {
      status = 'declined'
      return apiResult(409, {
        error: {
          code: 'invalid_transition',
          message: 'x',
          details: { action: 'cancel', status: 'declined' },
        },
      })
    })
    await renderRounds('/member/my-rounds/b1')

    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel round' }))
    await confirmAlert('Cancel round')

    expect(await screen.findByText(/This round is now declined/)).toBeTruthy()
    expect(await screen.findByText('DECLINED')).toBeTruthy()
  })

  it('offers a no-show report once the tee time has passed', async () => {
    const teed = booking({ teeTime: new Date(Date.now() - 3600_000).toISOString() })
    apiGet(() => apiResult(200, teed))
    apiPost(() => apiResult(200, { ...teed, status: 'no_show' }))
    await renderRounds('/member/my-rounds/b1')

    await fireEvent.press(await screen.findByRole('button', { name: 'Report caddie no-show' }))
    expect(screen.queryByRole('button', { name: 'Cancel round' })).toBeNull()
    await confirmAlert('Report no-show')
    expect(api.POST).toHaveBeenCalledWith('/bookings/{id}/no-show', {
      params: { path: { id: 'b1' } },
    })
    expect(await screen.findByText('CADDIE NO-SHOW')).toBeTruthy()
  })

  it('marks a checked-in round complete', async () => {
    apiGet(() => apiResult(200, booking({ status: 'checked_in' })))
    apiPost(() => apiResult(200, booking({ status: 'completed' })))
    await renderRounds('/member/my-rounds/b1')

    await fireEvent.press(await screen.findByRole('button', { name: 'Mark round complete' }))
    await confirmAlert('Mark complete')
    expect(api.POST).toHaveBeenCalledWith('/bookings/{id}/complete', {
      params: { path: { id: 'b1' } },
    })
    expect(await screen.findByText('REVIEW YOUR CADDIE')).toBeTruthy()
  })

  it('shows not found', async () => {
    apiGet(() => apiResult(404, { error: { code: 'booking_not_found', message: 'x' } }))
    await renderRounds('/member/my-rounds/b1')
    expect(await screen.findByText('This round couldn’t be found.')).toBeTruthy()
  })
})

describe('review', () => {
  it('reviews the caddie after a completed round', async () => {
    apiGet(() => apiResult(200, booking({ status: 'completed' })))
    apiPost(() =>
      apiResult(201, {
        id: 'r1',
        bookingId: 'b1',
        author: 'golfer',
        rating: 4,
        comment: 'Great reads',
        createdAt: '',
      }),
    )
    await renderRounds('/member/my-rounds/b1')

    const submit = await screen.findByRole('button', { name: 'Submit review' })
    expect(submit.props.accessibilityState.disabled).toBe(true)
    await fireEvent.press(screen.getByRole('radio', { name: '4 stars' }))
    await fireEvent.changeText(screen.getByLabelText('Comment (optional)'), '  Great reads ')
    await fireEvent.press(screen.getByRole('button', { name: 'Submit review' }))

    expect(api.POST).toHaveBeenCalledWith('/bookings/{id}/reviews', {
      params: { path: { id: 'b1' } },
      body: { rating: 4, comment: 'Great reads' },
    })
    expect(await screen.findByText(/your review of Eleanor Whitfield is in/)).toBeTruthy()
  })

  it('handles an existing review', async () => {
    apiGet(() => apiResult(200, booking({ status: 'completed' })))
    apiPost(() => apiResult(409, { error: { code: 'review_exists', message: 'x' } }))
    await renderRounds('/member/my-rounds/b1')

    await fireEvent.press(await screen.findByRole('radio', { name: '5 stars' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Submit review' }))
    await waitFor(() =>
      expect(screen.getByText('You’ve reviewed Eleanor Whitfield for this round.')).toBeTruthy(),
    )
  })
})
