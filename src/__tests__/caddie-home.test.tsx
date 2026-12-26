// Caddie Home, Apply to clubs and Availability (MOB-4), with a fake API.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { ReactElement } from 'react'

import { api } from '@/api'
import { ApplyScreen } from '@/components/caddie/apply-screen'
import { AvailabilityScreen } from '@/components/caddie/availability-screen'
import { CaddieHomeScreen } from '@/components/caddie/home-screen'

jest.mock('@/api', () => ({
  api: { GET: jest.fn(), POST: jest.fn(), PUT: jest.fn(), PATCH: jest.fn(), DELETE: jest.fn() },
}))
jest.mock('@/lib/me', () => ({
  useMe: () => ({ data: { caddie: { name: 'James Whitfield' } } }),
}))
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}))
jest.mock('@expo/vector-icons/Feather', () => 'Feather')

// Not from '@/testing/auth': that pulls in firebase/auth through the session.
// gcTime Infinity: no garbage-collection timers left running after a test.
const clients: QueryClient[] = []
function testQueryClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  })
  clients.push(client)
  return client
}
afterEach(() => clients.splice(0).forEach((c) => c.clear()))

function apiResult(status: number, body?: unknown) {
  const ok = status < 400
  return Promise.resolve({
    data: ok ? body : undefined,
    error: ok ? undefined : body,
    response: { status },
  })
}

const NY = 'America/New_York'
const clubA = { id: 'club-a', name: 'Augusta Pines', logoUrl: null, timezone: NY }
const clubB = { id: 'club-b', name: 'Birch Hollow', logoUrl: null, timezone: NY }

function affiliation(club: typeof clubA, status: string, suggestedRateCents: number | null) {
  return {
    id: `aff-${club.id}`,
    caddieId: 'c1',
    clubId: club.id,
    status,
    level: null,
    suggestedRateCents,
    loopsCompleted: 0,
    createdAt: '',
    updatedAt: '',
    club,
  }
}

function booking(id: string, status: string, teeTime: string) {
  return {
    id,
    clubId: clubA.id,
    golferId: 'g1',
    caddieId: 'c1',
    teeTime,
    endsAt: teeTime,
    players: 3,
    status,
    suggestedRateCents: null,
    notes: null,
    expiresAt: null,
    createdAt: '',
    updatedAt: '',
    club: clubA,
    caddie: { id: 'c1', name: 'James', photoUrl: null },
    golfer: { id: 'g1', name: 'R. Ashby', photoUrl: null },
  }
}

const page = (items: unknown[]) => ({ items, page: { limit: 100, offset: 0, nextOffset: null } })

type Routes = Record<string, (init: { params?: { query?: Record<string, unknown> } }) => unknown>

function apiServes(routes: Routes) {
  jest.mocked(api.GET).mockImplementation(((path: string, init: never) => {
    const handler = routes[path]
    if (!handler) return apiResult(404, { error: { code: 'not_found', message: path } })
    return apiResult(200, handler(init ?? {}))
  }) as never)
}

function renderWithQuery(ui: ReactElement) {
  return render(<QueryClientProvider client={testQueryClient()}>{ui}</QueryClientProvider>)
}

beforeEach(() => jest.clearAllMocks())

describe('caddie Home', () => {
  const future = new Date(Date.now() + 3 * 86_400_000).toISOString()

  beforeEach(() =>
    apiServes({
      '/caddies/me/affiliations': () =>
        page([affiliation(clubA, 'approved', 8500), affiliation(clubB, 'pending', null)]),
      '/caddies/me/bookings': ({ params }) =>
        params?.query?.status === 'requested'
          ? page([booking('b1', 'requested', future), booking('b2', 'requested', future)])
          : page([booking('b3', 'confirmed', future)]),
    }),
  )

  it('greets the caddie and shows the next loop, pending requests and clubs', async () => {
    await renderWithQuery(<CaddieHomeScreen />)

    expect(screen.getByText('JAMES')).toBeTruthy()
    expect(await screen.findByText('NEXT LOOP')).toBeTruthy()
    expect(screen.getByText(/Augusta Pines · R\. Ashby · 3 players/)).toBeTruthy()
    expect(await screen.findByLabelText('pending: 2 requests')).toBeTruthy()
    expect(screen.getByLabelText('your rate: $85 / round · shown to members')).toBeTruthy()
    expect(screen.getByLabelText('clubs: 1 approved')).toBeTruthy()
    expect(screen.getByText('Birch Hollow')).toBeTruthy()
    expect(screen.getByText('Pending')).toBeTruthy()
    // Hidden for the MVP (API-CAD-1).
    expect(screen.queryByText(/duty/i)).toBeNull()
    expect(screen.queryByText(/radius|in range/i)).toBeNull()
  })

  it('saves a suggested rate in cents', async () => {
    jest
      .mocked(api.PUT)
      .mockImplementation((() => apiResult(200, affiliation(clubB, 'pending', 9050))) as never)
    await renderWithQuery(<CaddieHomeScreen />)

    await fireEvent.press(await screen.findByRole('button', { name: 'Set rate' }))
    await fireEvent.changeText(screen.getByLabelText('Suggested rate at Birch Hollow'), '90.50')
    await fireEvent.press(screen.getByRole('button', { name: 'Save rate' }))

    await waitFor(() =>
      expect(api.PUT).toHaveBeenCalledWith('/caddies/me/clubs/{id}/rate', {
        params: { path: { id: 'club-b' } },
        body: { suggestedRateCents: 9050 },
      }),
    )
  })

  it('rejects a rate that is not a dollar amount', async () => {
    await renderWithQuery(<CaddieHomeScreen />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit rate' }))
    await fireEvent.changeText(screen.getByLabelText('Suggested rate at Augusta Pines'), 'lots')
    await fireEvent.press(screen.getByRole('button', { name: 'Save rate' }))
    expect(screen.getByText('Enter a rate in dollars, up to $1,000.')).toBeTruthy()
    expect(api.PUT).not.toHaveBeenCalled()
  })

  it('shows an empty state with no clubs and an error with Try again', async () => {
    apiServes({
      '/caddies/me/bookings': () => page([]),
      '/caddies/me/affiliations': () => page([]),
    })
    await renderWithQuery(<CaddieHomeScreen />)
    expect(await screen.findByText(/not on a club’s roster yet/)).toBeTruthy()
    expect(screen.getByText('No loops booked')).toBeTruthy()

    jest.mocked(api.GET).mockImplementation((() => apiResult(500, {})) as never)
    await screen.unmount()
    await renderWithQuery(<CaddieHomeScreen />)
    expect(await screen.findByText('Couldn’t load your clubs.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })
})

describe('Apply to clubs', () => {
  it('searches clubs and applies to one', async () => {
    const queries: unknown[] = []
    apiServes({
      '/caddies/me/affiliations': () => page([affiliation(clubB, 'pending', null)]),
      '/clubs': ({ params }) => {
        queries.push(params?.query?.query)
        return page([
          {
            id: 'club-a',
            name: 'Augusta Pines',
            address: 'Aiken, SC',
            zipcode: '29801',
            logoUrl: null,
          },
          {
            id: 'club-b',
            name: 'Birch Hollow',
            address: 'Stowe, VT',
            zipcode: '05672',
            logoUrl: null,
          },
        ])
      },
    })
    jest
      .mocked(api.POST)
      .mockImplementation((() => apiResult(201, affiliation(clubA, 'pending', null))) as never)
    await renderWithQuery(<ApplyScreen />)

    expect(await screen.findByText('Aiken, SC')).toBeTruthy()
    // Already applied to Birch Hollow.
    expect(screen.getByText('Pending')).toBeTruthy()
    await fireEvent.changeText(screen.getByLabelText('Search clubs'), 'aug')
    await waitFor(() => expect(queries).toContain('aug'))

    await fireEvent.press(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith('/clubs/{id}/affiliations', {
        params: { path: { id: 'club-a' } },
        body: {},
      }),
    )
  })
})

describe('Availability', () => {
  // Sunday Dec 6 2026, 5:00 AM in New York.
  const now = new Date('2026-12-06T10:00:00Z')

  function serve(opts: {
    windows?: unknown[]
    occurrences?: unknown[]
    clubs?: (typeof clubA)[]
    settings?: object
  }) {
    const clubs = opts.clubs ?? [clubA]
    apiServes({
      '/caddies/me/affiliations': () => page(clubs.map((c) => affiliation(c, 'approved', null))),
      '/clubs/{id}': () => ({
        ...clubA,
        address: '',
        zipcode: '',
        caddieResponseWindowMinutes: 3,
        defaultRoundMinutes: 240,
        firstTeeMinutes: 360,
        lastTeeMinutes: 990,
        teeIntervalMinutes: 10,
        ...opts.settings,
      }),
      '/caddies/me/availability': () => page(opts.windows ?? []),
      '/caddies/me/availability/occurrences': () => ({ items: opts.occurrences ?? [] }),
    })
    jest.mocked(api.POST).mockImplementation((() => apiResult(201, {})) as never)
    jest.mocked(api.PATCH).mockImplementation((() => apiResult(200, {})) as never)
    jest.mocked(api.DELETE).mockImplementation((() => apiResult(204)) as never)
  }

  const window = (
    id: string,
    startAt: string,
    endAt: string,
    recurrenceRule: string | null = null,
  ) => ({
    id,
    caddieId: 'c1',
    clubId: clubA.id,
    startAt,
    endAt,
    recurrenceRule,
    createdAt: '',
    updatedAt: '',
    club: clubA,
  })

  it('creates a window for the picked start times', async () => {
    serve({})
    await renderWithQuery(<AvailabilityScreen now={now} />)

    expect(await screen.findByText('Sunday, December 6')).toBeTruthy()
    expect(await screen.findByText('0 open')).toBeTruthy()
    await fireEvent.press(screen.getByRole('checkbox', { name: '6:00 AM' }))
    await fireEvent.press(screen.getByRole('checkbox', { name: '6:30 AM' }))
    expect(screen.getByText('2 open')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith('/caddies/me/availability', {
        body: {
          clubId: 'club-a',
          startAt: '2026-12-06T11:00:00.000Z',
          endAt: '2026-12-06T15:59:00.000Z',
        },
      }),
    )
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull())
  })

  it('shows saved times and clears them', async () => {
    const w = window('w1', '2026-12-08T11:00:00Z', '2026-12-08T15:00:00Z')
    serve({
      windows: [w],
      occurrences: [
        {
          availabilityId: 'w1',
          clubId: clubA.id,
          timezone: NY,
          startAt: w.startAt,
          endAt: w.endAt,
        },
      ],
    })
    await renderWithQuery(<AvailabilityScreen now={now} />)

    await fireEvent.press(await screen.findByRole('button', { name: 'Tuesday, December 8' }))
    expect(await screen.findByText('1 open')).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: '6:00 AM' }).props.accessibilityState.checked).toBe(
      true,
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Clear' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(api.DELETE).toHaveBeenCalledWith('/caddies/me/availability/{id}', {
        params: { path: { id: 'w1' } },
      }),
    )
    expect(api.POST).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull())
  })

  it('locks times from repeating windows and fills the whole day', async () => {
    const r = window('r1', '2026-12-06T13:00:00Z', '2026-12-06T17:00:00Z', 'FREQ=WEEKLY;BYDAY=SU')
    serve({
      windows: [r],
      occurrences: [
        {
          availabilityId: 'r1',
          clubId: clubA.id,
          timezone: NY,
          startAt: r.startAt,
          endAt: r.endAt,
        },
      ],
    })
    await renderWithQuery(<AvailabilityScreen now={now} />)

    const locked = await screen.findByRole('checkbox', { name: '8:00 AM' })
    expect(locked.props.accessibilityState).toEqual({ checked: true, disabled: true })
    await fireEvent.press(screen.getByRole('button', { name: 'Whole day' }))
    expect(screen.getByText('22 open')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    // 6:00–7:30 before the locked 8:00, then 8:30–4:30 after it.
    await waitFor(() => expect(api.POST).toHaveBeenCalledTimes(2))
    expect(jest.mocked(api.POST).mock.calls.map((c) => (c[1] as { body: object }).body)).toEqual([
      { clubId: 'club-a', startAt: '2026-12-06T11:00:00.000Z', endAt: '2026-12-06T16:59:00.000Z' },
      { clubId: 'club-a', startAt: '2026-12-06T13:30:00.000Z', endAt: '2026-12-07T01:59:00.000Z' },
    ])
    expect(api.PATCH).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull())
  })

  it('shows the club’s hours and keeps saved availability outside them', async () => {
    // Saved for 6:00 to 8:30 AM; the club now starts at 8:10.
    const w = window('w1', '2026-12-08T11:00:00Z', '2026-12-08T17:30:00Z')
    serve({
      settings: { firstTeeMinutes: 490, lastTeeMinutes: 700 },
      windows: [w],
      occurrences: [
        {
          availabilityId: 'w1',
          clubId: clubA.id,
          timezone: NY,
          startAt: w.startAt,
          endAt: w.endAt,
        },
      ],
    })
    await renderWithQuery(<AvailabilityScreen now={now} />)

    await fireEvent.press(await screen.findByRole('button', { name: 'Tuesday, December 8' }))
    expect(await screen.findByText('2 open')).toBeTruthy()
    const shown = screen.getAllByRole('checkbox').map((c) => c.props.accessibilityLabel)
    expect(shown[0]).toBe('8:00 AM')
    expect(shown.at(-1)).toBe('11:30 AM')
    expect(screen.queryByText('AFTERNOON')).toBeNull()

    await fireEvent.press(screen.getByRole('checkbox', { name: '8:30 AM' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    // 6:00 stays; 8:00 now runs through 8:29.
    await waitFor(() =>
      expect(api.PATCH).toHaveBeenCalledWith('/caddies/me/availability/{id}', {
        params: { path: { id: 'w1' } },
        body: { startAt: '2026-12-08T11:00:00.000Z', endAt: '2026-12-08T17:29:00.000Z' },
      }),
    )
    expect(api.DELETE).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull())
  })

  it('picks between several approved clubs', async () => {
    serve({ clubs: [clubA, clubB] })
    await renderWithQuery(<AvailabilityScreen now={now} />)
    const b = await screen.findByRole('radio', { name: 'Birch Hollow' })
    await fireEvent.press(b)
    expect(
      screen.getByRole('radio', { name: 'Birch Hollow' }).props.accessibilityState.selected,
    ).toBe(true)
  })

  it('asks a caddie with no approved club to apply first', async () => {
    apiServes({ '/caddies/me/affiliations': () => page([affiliation(clubA, 'pending', null)]) })
    await renderWithQuery(<AvailabilityScreen now={now} />)
    expect(
      await screen.findByText('You can set availability once a club approves you.'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Apply to a club' })).toBeTruthy()
  })
})
