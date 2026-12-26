// Member Caddies tab (MOB-1): join a club, caddies list, caddie profile.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { onAuthStateChanged } from 'firebase/auth'

import { api } from '@/api'
import CaddieProfile from '@/app/member/caddies/[id]'
import CaddiesStack from '@/app/member/caddies/_layout'
import BookScreen from '@/app/member/caddies/book'
import CaddiesScreen from '@/app/member/caddies/index'
import JoinClubScreen from '@/app/member/caddies/join'
import { auth } from '@/lib/firebase'
import { apiResult, fakeUser, ProvidersLayout } from '@/testing/auth'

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
const OTHER_CLUB = '22222222-2222-4222-8222-222222222222'
const CADDIE = '33333333-3333-4333-8333-333333333333'

const page = (items: unknown[], nextOffset: number | null = null) => ({
  items,
  page: { limit: 20, offset: 0, nextOffset },
})

function me(favoriteCaddieIds: string[] = []) {
  return {
    user: { id: 'u1', email: 'r.ashby@example.com', phone: null, createdAt: '', updatedAt: '' },
    roles: ['golfer'],
    golfer: {
      id: 'g1',
      userId: 'u1',
      name: 'Mr. Ashby',
      zipcode: '22901',
      handicap: null,
      homeClubId: null,
      photoUrl: null,
      createdAt: '',
      updatedAt: '',
      favoriteCaddieIds,
    },
    caddie: null,
    club: null,
  }
}

function membership(status: 'pending' | 'active', clubId = CLUB, name = 'Farmington CC') {
  return {
    id: `m-${clubId}`,
    golferId: 'g1',
    clubId,
    role: 'member',
    memberNumber: null,
    status,
    createdAt: '',
    updatedAt: '',
    club: { id: clubId, name, logoUrl: null },
  }
}

const club = {
  id: CLUB,
  name: 'Farmington CC',
  address: 'Charlottesville, VA',
  zipcode: '22901',
  timezone: 'America/New_York',
  logoUrl: null,
  caddieResponseWindowMinutes: 30,
  defaultRoundMinutes: 270,
  firstTeeMinutes: 480,
  lastTeeMinutes: 960,
  teeIntervalMinutes: 10,
}

const caddie = {
  id: CADDIE,
  name: 'Eleanor Whitfield',
  photoUrl: null,
  yearsExperience: 6,
  level: 'A',
  ratingAvg: 4.9,
  ratingCount: 12,
  loopsAtClub: 340,
  suggestedRateCents: 9500,
  favorite: false,
  loopedWithYou: false,
  age: null,
  handicap: null,
  trainedAt: null,
}

type Routes = Record<string, (options?: { params?: { query?: object } }) => unknown>

/** Fakes api.GET by path; anything missing is a 404. */
function serve(routes: Routes) {
  jest.mocked(api.GET).mockImplementation(((path: string, options?: never) => {
    const handler = routes[path]
    return handler ? handler(options) : apiResult(404, { error: { code: 'not_found' } })
  }) as never)
}

function signedIn() {
  const user = fakeUser()
  ;(auth as { currentUser: unknown }).currentUser = user
  jest.mocked(onAuthStateChanged).mockImplementation((_auth, next) => {
    if (typeof next === 'function') next(user as never)
    return () => {}
  })
}

async function renderCaddies(initialUrl = '/member/caddies') {
  return renderRouter(
    {
      _layout: ProvidersLayout,
      'member/caddies/_layout': CaddiesStack,
      'member/caddies/index': CaddiesScreen,
      'member/caddies/[id]': CaddieProfile,
      'member/caddies/join': JoinClubScreen,
      'member/caddies/book': BookScreen,
    },
    { initialUrl },
  )
}

beforeEach(() => {
  jest.clearAllMocks()
  // Friday 2027-03-05, 10:05 in New York.
  jest.useFakeTimers({ now: new Date('2027-03-05T15:05:00Z'), advanceTimers: true })
  signedIn()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('join a club', () => {
  it('searches clubs and requests to join', async () => {
    let memberships = [membership('pending', OTHER_CLUB, 'Keswick Hall')]
    serve({
      '/me': () => apiResult(200, me()),
      '/golfers/me/memberships': () => apiResult(200, page(memberships)),
      '/clubs': (o) =>
        apiResult(
          200,
          page(
            (o?.params?.query as { query?: string })?.query === 'farm'
              ? [
                  {
                    id: CLUB,
                    name: 'Farmington CC',
                    address: 'Charlottesville, VA',
                    zipcode: '22901',
                    logoUrl: null,
                  },
                ]
              : [],
          ),
        ),
    })
    jest.mocked(api.POST).mockImplementation((() => {
      memberships = [...memberships, membership('pending')]
      return apiResult(201, membership('pending'))
    }) as never)

    await renderCaddies()

    expect(await screen.findByText('Join a club')).toBeTruthy()
    expect(screen.getByTestId(`pending-${OTHER_CLUB}`)).toBeTruthy()
    expect(await screen.findByText('No clubs found')).toBeTruthy()

    await fireEvent.changeText(screen.getByLabelText('Search clubs'), 'farm')
    await act(() => jest.advanceTimersByTimeAsync(400))
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Request to join Farmington CC' }),
    )

    expect(api.POST).toHaveBeenCalledWith('/clubs/{id}/memberships', {
      params: { path: { id: CLUB } },
      body: { role: 'member' },
    })
    expect(api.GET).toHaveBeenCalledWith('/clubs', {
      params: { query: { limit: 20, offset: 0, query: 'farm' } },
    })
    expect(await screen.findByTestId(`pending-${CLUB}`)).toBeTruthy()
  })

  it('shows an error with retry when memberships fail to load', async () => {
    serve({
      '/me': () => apiResult(200, me()),
      '/golfers/me/memberships': () => apiResult(500, { error: { code: 'internal' } }),
    })
    await renderCaddies()
    expect(await screen.findByText('Couldn’t load your clubs')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })
})

describe('caddies list', () => {
  const routes = (caddies: unknown[] = [caddie]): Routes => ({
    '/me': () => apiResult(200, me()),
    '/golfers/me/memberships': () => apiResult(200, page([membership('active')])),
    '/clubs/{id}': () => apiResult(200, club),
    '/caddies/{id}': () => apiResult(200, { ...caddie, bio: null }),
    '/clubs/{id}/caddies/available': () =>
      apiResult(200, { ...page(caddies), teeTime: '', roundEndsAt: '' }),
  })

  it('loads caddies for the first tee time left today', async () => {
    serve(routes())
    await renderCaddies()

    expect(await screen.findByText('Eleanor Whitfield')).toBeTruthy()
    expect(screen.getByText('MR. ASHBY')).toBeTruthy()
    expect(screen.getByText('$95')).toBeTruthy()
    expect(screen.getByText('340')).toBeTruthy()
    expect(screen.getByText('4.9')).toBeTruthy()
    expect(screen.getByText('6 seasons caddying')).toBeTruthy()
    // 10:10 AM in New York is 15:10 UTC.
    expect(api.GET).toHaveBeenCalledWith('/clubs/{id}/caddies/available', {
      params: {
        path: { id: CLUB },
        query: { tee_time: '2027-03-05T15:10:00.000Z', limit: 20, offset: 0 },
      },
    })
    // Hidden for the MVP.
    expect(screen.queryByText(/on duty/i)).toBeNull()
    // Null fields hide their rows.
    expect(screen.queryByText('AGE')).toBeNull()
    expect(screen.queryByText('HANDICAP')).toBeNull()
    expect(screen.queryByText('TRAINED AT')).toBeNull()
  })

  it('shows age, handicap and trained at on the card when set', async () => {
    serve(routes([{ ...caddie, age: 34, handicap: -2, trainedAt: 'Pinehurst Caddie Academy' }]))
    await renderCaddies()

    expect(await screen.findByText('Eleanor Whitfield')).toBeTruthy()
    expect(screen.getByText('AGE')).toBeTruthy()
    expect(screen.getByText('34')).toBeTruthy()
    expect(screen.getByText('HANDICAP')).toBeTruthy()
    expect(screen.getByText('+2')).toBeTruthy()
    expect(screen.getByText('Pinehurst Caddie Academy')).toBeTruthy()
  })

  it('refetches for another day and tee time', async () => {
    serve(routes())
    await renderCaddies()
    await screen.findByText('Eleanor Whitfield')

    await fireEvent.press(screen.getByRole('button', { name: 'SAT 6' }))
    // 49 times a day: only the picked hour's are listed.
    expect(await screen.findByRole('button', { name: 'Tee time 8:00 AM' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /^Tee time/ })).toHaveLength(6)
    await fireEvent.press(screen.getByRole('button', { name: '1 PM tee times' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Tee time 1:20 PM' }))

    await waitFor(() =>
      expect(api.GET).toHaveBeenCalledWith('/clubs/{id}/caddies/available', {
        params: {
          path: { id: CLUB },
          query: { tee_time: '2027-03-06T18:20:00.000Z', limit: 20, offset: 0 },
        },
      }),
    )
  })

  it('lists a short day’s times in one row', async () => {
    serve({
      ...routes(),
      '/clubs/{id}': () => apiResult(200, { ...club, teeIntervalMinutes: 60 }),
    })
    await renderCaddies()
    await fireEvent.press(await screen.findByRole('button', { name: 'SAT 6' }))
    expect(await screen.findByRole('button', { name: 'Tee time 8:00 AM' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /^Tee time/ })).toHaveLength(9)
    expect(screen.queryByRole('button', { name: /AM tee times$/ })).toBeNull()
  })

  it('shows an empty state when nobody is free', async () => {
    serve(routes([]))
    await renderCaddies()
    expect(await screen.findByText('No caddies available')).toBeTruthy()
  })

  it('favorites a caddie from the card', async () => {
    serve(routes())
    jest
      .mocked(api.PUT)
      .mockImplementation((() => apiResult(200, { favoriteCaddieIds: [CADDIE] })) as never)
    await renderCaddies()

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Add Eleanor Whitfield to favorites' }),
    )

    expect(api.PUT).toHaveBeenCalledWith('/golfers/me/favorites/{caddieId}', {
      params: { path: { caddieId: CADDIE } },
    })
    expect(
      await screen.findByRole('button', { name: 'Remove Eleanor Whitfield from favorites' }),
    ).toBeTruthy()
  })

  it('opens the Book sheet from Book', async () => {
    serve(routes())
    const router = await renderCaddies()
    await fireEvent.press(await screen.findByRole('button', { name: 'Book Eleanor Whitfield' }))

    expect(await screen.findByText('Book Eleanor')).toBeTruthy()
    expect(router.getPathname()).toBe('/member/caddies/book')
    expect(router.getSearchParams()).toEqual({
      caddieId: CADDIE,
      clubId: CLUB,
      teeTime: '2027-03-05T15:10:00.000Z',
    })
  })
})

describe('caddie profile', () => {
  const profile = {
    id: CADDIE,
    name: 'Eleanor Whitfield',
    photoUrl: null,
    bio: 'UVA women’s golf.',
    yearsExperience: 6,
    ratingAvg: 4.9,
    ratingCount: 1,
    age: null,
    handicap: null,
    trainedAt: null,
  }
  const review = {
    id: 'r1',
    rating: 5,
    comment: 'Read every green.',
    createdAt: '2027-02-01T15:00:00Z',
    reviewer: { id: 'g2', name: 'Pat Lee', photoUrl: null },
  }

  it('shows the profile and reviews, and unfavorites', async () => {
    serve({
      '/me': () => apiResult(200, me([CADDIE])),
      '/caddies/{id}': () => apiResult(200, profile),
      '/caddies/{id}/reviews': () => apiResult(200, page([review])),
    })
    jest
      .mocked(api.DELETE)
      .mockImplementation((() => apiResult(200, { favoriteCaddieIds: [] })) as never)

    await renderCaddies(`/member/caddies/${CADDIE}?clubId=${CLUB}&teeTime=2027-03-06T13:00:00.000Z`)

    expect(await screen.findByText('UVA women’s golf.')).toBeTruthy()
    expect(await screen.findByText('Read every green.')).toBeTruthy()
    expect(screen.getByLabelText('5 out of 5 stars')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Book Eleanor Whitfield' })).toBeTruthy()

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Remove Eleanor Whitfield from favorites' }),
    )
    expect(api.DELETE).toHaveBeenCalledWith('/golfers/me/favorites/{caddieId}', {
      params: { path: { caddieId: CADDIE } },
    })
    expect(
      await screen.findByRole('button', { name: 'Add Eleanor Whitfield to favorites' }),
    ).toBeTruthy()
  })

  it('shows the age, never a birth date, with handicap and trained at', async () => {
    serve({
      '/me': () => apiResult(200, me()),
      // The API never sends birthDate to golfers; even if it did, it stays hidden.
      '/caddies/{id}': () =>
        apiResult(200, {
          ...profile,
          age: 29,
          birthDate: '1997-05-17',
          handicap: 8.4,
          trainedAt: 'Bandon Dunes',
        }),
      '/caddies/{id}/reviews': () => apiResult(200, page([])),
    })
    await renderCaddies(`/member/caddies/${CADDIE}`)

    expect(await screen.findByText('AGE')).toBeTruthy()
    expect(screen.getByText('29')).toBeTruthy()
    expect(screen.getByText('8.4')).toBeTruthy()
    expect(screen.getByText('TRAINED AT')).toBeTruthy()
    expect(screen.getByText('Bandon Dunes')).toBeTruthy()
    expect(screen.queryByText(/birth/i)).toBeNull()
    expect(screen.queryByText(/1997/)).toBeNull()
    expect(screen.queryByText(/May 17/)).toBeNull()
  })

  it('hides age, handicap and trained at when they are null', async () => {
    serve({
      '/me': () => apiResult(200, me()),
      '/caddies/{id}': () => apiResult(200, profile),
      '/caddies/{id}/reviews': () => apiResult(200, page([])),
    })
    await renderCaddies(`/member/caddies/${CADDIE}`)

    expect(await screen.findByText('UVA women’s golf.')).toBeTruthy()
    expect(screen.queryByText('AGE')).toBeNull()
    expect(screen.queryByText('HANDICAP')).toBeNull()
    expect(screen.queryByText('TRAINED AT')).toBeNull()
  })

  it('shows empty reviews and no Book without a tee time', async () => {
    serve({
      '/me': () => apiResult(200, me()),
      '/caddies/{id}': () => apiResult(200, { ...profile, ratingCount: 0 }),
      '/caddies/{id}/reviews': () => apiResult(200, page([])),
    })
    await renderCaddies(`/member/caddies/${CADDIE}`)
    expect(await screen.findByText('No reviews yet')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Book Eleanor Whitfield' })).toBeNull()
  })

  it('shows an error for a missing caddie', async () => {
    serve({ '/me': () => apiResult(200, me()) })
    await renderCaddies(`/member/caddies/${CADDIE}`)
    expect(await screen.findByText('Couldn’t load this caddie')).toBeTruthy()
  })
})
