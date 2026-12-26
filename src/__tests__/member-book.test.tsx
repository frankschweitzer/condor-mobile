// Book sheet and Booked (MOB-2).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Slot } from 'expo-router'
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { onAuthStateChanged } from 'firebase/auth'
import { Text } from 'react-native'

import { api } from '@/api'
import CaddiesStack from '@/app/member/caddies/_layout'
import BookScreen from '@/app/member/caddies/book'
import BookedRoute from '@/app/member/caddies/booked'
import { auth } from '@/lib/firebase'
import { SessionProvider } from '@/lib/session'
import { apiResult, fakeUser } from '@/testing/auth'

jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }))
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(),
  signOut: jest.fn(() => Promise.resolve()),
}))
jest.mock('@/api', () => ({
  api: { GET: jest.fn(), POST: jest.fn(), PUT: jest.fn(), DELETE: jest.fn() },
}))
jest.mock('@expo/vector-icons/Feather', () => 'Feather')
jest.mock('@expo/vector-icons/FontAwesome', () => 'FontAwesome')

const CLUB = '11111111-1111-4111-8111-111111111111'
const CADDIE = '33333333-3333-4333-8333-333333333333'
const BOOKING = '44444444-4444-4444-8444-444444444444'
const TEE = '2027-03-05T15:30:00.000Z' // 10:30 AM in New York

const club = {
  id: CLUB,
  name: 'Bethesda Country Club',
  address: 'Bethesda, MD',
  zipcode: '20817',
  timezone: 'America/New_York',
  logoUrl: null,
  caddieResponseWindowMinutes: 30,
  defaultRoundMinutes: 270,
  firstTeeMinutes: 480,
  lastTeeMinutes: 960,
  teeIntervalMinutes: 10,
}

const publicCaddie = {
  id: CADDIE,
  name: 'Eleanor Whitfield',
  photoUrl: null,
  bio: null,
  yearsExperience: 6,
  ratingAvg: 4.9,
  ratingCount: 12,
}

function bookingView(overrides: object = {}) {
  return {
    id: BOOKING,
    clubId: CLUB,
    golferId: 'g1',
    caddieId: CADDIE,
    teeTime: '2027-03-05T16:00:00.000Z',
    endsAt: '2027-03-05T20:30:00.000Z',
    players: 3,
    status: 'requested',
    suggestedRateCents: 9500,
    notes: null,
    // 10:05 now; the club gives caddies 30 minutes.
    expiresAt: '2027-03-05T15:35:00.000Z',
    createdAt: '2027-03-05T15:05:00.000Z',
    updatedAt: '2027-03-05T15:05:00.000Z',
    club: { id: CLUB, name: club.name, timezone: club.timezone, logoUrl: null },
    caddie: { id: CADDIE, name: 'Eleanor Whitfield', photoUrl: null },
    golfer: { id: 'g1', name: 'Mr. Ashby', photoUrl: null },
    ...overrides,
  }
}

type Routes = Record<string, () => unknown>

function serve(routes: Routes) {
  jest.mocked(api.GET).mockImplementation(((path: string) => {
    const handler = routes[path]
    return handler ? handler() : apiResult(404, { error: { code: 'not_found' } })
  }) as never)
}

const baseRoutes = (booking = bookingView()): Routes => ({
  '/me': () => apiResult(200, { user: {}, roles: ['golfer'], golfer: { name: 'Mr. Ashby' } }),
  '/clubs/{id}': () => apiResult(200, club),
  '/caddies/{id}': () => apiResult(200, publicCaddie),
  '/bookings/{id}': () => apiResult(200, booking),
})

let queryClient: QueryClient

function Layout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <Slot />
      </SessionProvider>
    </QueryClientProvider>
  )
}

function CaddiesIndex() {
  return <Text>Caddies list</Text>
}

function RoundDetail() {
  return <Text>Round detail</Text>
}

async function renderBook(
  initialUrl = `/member/caddies/book?caddieId=${CADDIE}&clubId=${CLUB}&teeTime=${encodeURIComponent(TEE)}`,
) {
  return renderRouter(
    {
      _layout: Layout,
      'member/caddies/_layout': CaddiesStack,
      'member/caddies/index': CaddiesIndex,
      'member/caddies/book': BookScreen,
      'member/caddies/booked': BookedRoute,
      'member/my-rounds/[id]': RoundDetail,
    },
    { initialUrl },
  )
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers({ now: new Date('2027-03-05T15:05:00Z'), advanceTimers: true })
  // gcTime Infinity: no garbage-collection timers left running after a test.
  queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  })
  const user = fakeUser()
  ;(auth as { currentUser: unknown }).currentUser = user
  jest.mocked(onAuthStateChanged).mockImplementation((_auth, next) => {
    if (typeof next === 'function') next(user as never)
    return () => {}
  })
})

afterEach(() => {
  jest.useRealTimers()
})

describe('Book sheet', () => {
  it('shows the caddie, club, rate and nearby tee times', async () => {
    serve(baseRoutes())
    queryClient.setQueryData(['available-caddies', CLUB, TEE], {
      pages: [{ items: [{ id: CADDIE, suggestedRateCents: 9500 }], page: {} }],
      pageParams: [0],
    })
    await renderBook()

    expect(await screen.findByText('Book Eleanor')).toBeTruthy()
    expect(
      screen.getByText('Bethesda Country Club · $95 per round, paid to Eleanor directly'),
    ).toBeTruthy()
    for (const time of ['10:30 AM', '10:40 AM', '10:50 AM', '11:00 AM']) {
      expect(screen.getByRole('button', { name: `Tee time ${time}, Fri, Mar 5` })).toBeTruthy()
    }
    expect(
      screen.getByRole('button', { name: 'Tee time 10:30 AM, Fri, Mar 5' }).props
        .accessibilityState,
    ).toMatchObject({ selected: true })
    // Hidden for the MVP.
    expect(screen.queryByText(/instant/i)).toBeNull()
  })

  it('books, refreshes My rounds and available caddies, and shows Booked', async () => {
    serve(baseRoutes())
    queryClient.setQueryData(['golfers', 'me', 'bookings'], { pages: [], pageParams: [] })
    queryClient.setQueryData(['available-caddies', CLUB, TEE], { pages: [], pageParams: [] })
    jest
      .mocked(api.POST)
      .mockImplementation((() => apiResult(201, { ...bookingView(), id: BOOKING })) as never)

    const router = await renderBook()
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Tee time 11:00 AM, Fri, Mar 5' }),
    )
    await fireEvent.press(screen.getByRole('button', { name: '3 players' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Prefer to walk' }))
    await fireEvent.changeText(screen.getByLabelText('Note for Eleanor'), 'Blue bag')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm booking' }))

    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith('/bookings', {
        body: {
          clubId: CLUB,
          caddieId: CADDIE,
          teeTime: '2027-03-05T16:00:00.000Z',
          players: 3,
          notes: 'Prefer to walk. Blue bag',
        },
      }),
    )
    expect(await screen.findByText('Eleanor is booked')).toBeTruthy()
    expect(router.getPathname()).toBe('/member/caddies/booked')
    expect(queryClient.getQueryState(['golfers', 'me', 'bookings'])?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(['available-caddies', CLUB, TEE])?.isInvalidated).toBe(true)
  })

  it.each([
    [
      'caddie_unavailable',
      409,
      'Eleanor was just booked for that time. Pick another tee time or caddie.',
    ],
    ['caddie_not_available', 409, 'Eleanor isn’t available at that tee time. Try another time.'],
    ['tee_time_in_past', 422, 'That tee time has passed. Pick a later one.'],
    [
      'validation_failed',
      400,
      'Something in this request isn’t valid. Check the tee time, players and note.',
    ],
  ])('shows a clear message for %s', async (code, status, message) => {
    serve(baseRoutes())
    jest
      .mocked(api.POST)
      .mockImplementation((() => apiResult(status, { error: { code, message: code } })) as never)

    const router = await renderBook()
    await fireEvent.press(await screen.findByRole('button', { name: 'Confirm booking' }))

    expect(await screen.findByText(message)).toBeTruthy()
    expect(router.getPathname()).toBe('/member/caddies/book')
  })
})

describe('when the club has changed its tee times', () => {
  const tile = (time: string) =>
    screen.queryByRole('button', { name: `Tee time ${time}, Fri, Mar 5` })
  const confirm = () => screen.getByRole('button', { name: 'Confirm booking' })

  it('refetches the club and asks for another time on tee_time_not_offered', async () => {
    let current = club
    serve({ ...baseRoutes(), '/clubs/{id}': () => apiResult(200, current) })
    const settings = { firstTeeMinutes: 485, lastTeeMinutes: 960, teeIntervalMinutes: 15 }
    jest.mocked(api.POST).mockImplementationOnce((() => {
      current = { ...club, ...settings }
      return apiResult(422, {
        error: {
          code: 'tee_time_not_offered',
          message: 'The club does not offer that tee time',
          details: { timezone: club.timezone, ...settings },
        },
      })
    }) as never)

    await renderBook()
    await fireEvent.changeText(await screen.findByLabelText('Note for Eleanor'), 'Blue bag')
    await fireEvent.press(confirm())

    expect(await screen.findByText(/no longer offered. Pick another time/)).toBeTruthy()
    // 8:05 every 15 minutes; nothing is picked for the golfer.
    await waitFor(() => expect(tile('10:30 AM')).toBeNull())
    expect(tile('10:35 AM')?.props.accessibilityState).toMatchObject({ selected: false })
    expect(confirm().props.accessibilityState).toMatchObject({ disabled: true })

    jest.mocked(api.POST).mockImplementation((() => apiResult(201, bookingView())) as never)
    await fireEvent.press(tile('10:35 AM')!)
    expect(screen.queryByText(/no longer offered/)).toBeNull()
    await fireEvent.press(confirm())
    await waitFor(() =>
      expect(api.POST).toHaveBeenLastCalledWith('/bookings', {
        body: {
          clubId: CLUB,
          caddieId: CADDIE,
          teeTime: '2027-03-05T15:35:00.000Z',
          players: 1,
          notes: 'Blue bag',
        },
      }),
    )
    expect(await screen.findByText('Eleanor is booked')).toBeTruthy()
  })

  it('keeps the form when the club can’t be refetched', async () => {
    let up = true
    serve({ ...baseRoutes(), '/clubs/{id}': () => (up ? apiResult(200, club) : apiResult(500)) })
    jest.mocked(api.POST).mockImplementation((() => {
      up = false
      return apiResult(422, { error: { code: 'tee_time_not_offered', message: '' } })
    }) as never)

    await renderBook()
    await fireEvent.press(await screen.findByRole('button', { name: 'Confirm booking' }))
    expect(await screen.findByText(/no longer offered. Pick another time/)).toBeTruthy()
    expect(confirm().props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('says so when the day has no tee times left', async () => {
    serve({
      ...baseRoutes(),
      '/clubs/{id}': () => apiResult(200, { ...club, lastTeeMinutes: 540 }),
    })
    await renderBook()
    expect(await screen.findByText(/No tee times left that day/)).toBeTruthy()
    expect(confirm().props.accessibilityState).toMatchObject({ disabled: true })
  })
})

describe('Booked', () => {
  it('shows the tee time, club and response window from expires_at', async () => {
    serve(baseRoutes())
    const router = await renderBook(`/member/caddies/booked?id=${BOOKING}`)

    expect(await screen.findByText('Eleanor is booked')).toBeTruthy()
    expect(screen.getByText('Friday, March 5 · 11:00 AM · Bethesda Country Club')).toBeTruthy()
    expect(
      screen.getByText(
        'Eleanor has been notified and has 30 minutes to accept. Settle the $95 rate with Eleanor directly.',
      ),
    ).toBeTruthy()
    expect(screen.queryByText(/3 minutes/)).toBeNull()

    // The countdown moves with the clock.
    await act(() => jest.advanceTimersByTimeAsync(10 * 60_000))
    expect(await screen.findByText(/has 20 minutes to accept/)).toBeTruthy()

    await fireEvent.press(screen.getByRole('button', { name: 'View my rounds' }))
    expect(await screen.findByText('Round detail')).toBeTruthy()
    expect(router.getPathname()).toBe(`/member/my-rounds/${BOOKING}`)
  })

  it('says when the caddie already accepted', async () => {
    serve(baseRoutes(bookingView({ status: 'confirmed' })))
    await renderBook(`/member/caddies/booked?id=${BOOKING}`)
    expect(await screen.findByText(/Eleanor accepted your request/)).toBeTruthy()
  })
})
