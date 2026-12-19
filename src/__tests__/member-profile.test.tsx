// Member Profile: edit name, handicap and home club, with a fake API.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Slot } from 'expo-router'
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import { onAuthStateChanged } from 'firebase/auth'

import { api } from '@/api'
import MemberProfile from '@/app/member/profile'
import { auth } from '@/lib/firebase'
import { SessionProvider } from '@/lib/session'
import { apiResult, fakeUser } from '@/testing/auth'

jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }))
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(),
  signOut: jest.fn(() => Promise.resolve()),
}))
jest.mock('@/api', () => ({ api: { GET: jest.fn(), POST: jest.fn(), PATCH: jest.fn() } }))
jest.mock('@expo/vector-icons/Feather', () => 'Feather')

const CLUB = '11111111-1111-4111-8111-111111111111'
const NEW_CLUB = '22222222-2222-4222-8222-222222222222'

let golfer = {
  id: 'g1',
  userId: 'u1',
  name: 'R. Ashby',
  zipcode: '20814',
  handicap: 12.4 as number | null,
  homeClubId: CLUB as string | null,
  photoUrl: null,
  createdAt: '',
  updatedAt: 'v1',
  favoriteCaddieIds: [],
}

function me() {
  return {
    user: { id: 'u1', email: 'r.ashby@example.com', phone: null, createdAt: '', updatedAt: '' },
    roles: ['golfer'],
    golfer,
    caddie: null,
    club: null,
  }
}

beforeEach(() => {
  jest.clearAllMocks()
  golfer = { ...golfer, name: 'R. Ashby', handicap: 12.4, homeClubId: CLUB }
  const user = fakeUser()
  ;(auth as { currentUser: unknown }).currentUser = user
  jest.mocked(onAuthStateChanged).mockImplementation((_auth, next) => {
    if (typeof next === 'function') next(user as never)
    return () => {}
  })
  jest.mocked(api.GET).mockImplementation(((path: string) => {
    if (path === '/me') return apiResult(200, me())
    if (path === '/clubs/{id}') return apiResult(200, { id: CLUB, name: 'Bethesda Country Club' })
    if (path === '/clubs')
      return apiResult(200, {
        items: [
          {
            id: NEW_CLUB,
            name: 'Congressional',
            address: 'Bethesda, MD',
            zipcode: '20817',
            logoUrl: null,
          },
        ],
        page: { limit: 10, offset: 0, nextOffset: null },
      })
    return apiResult(404, { error: { code: 'not_found', message: 'x' } })
  }) as never)
  jest.mocked(api.PATCH).mockImplementation(((_path: string, init: { body: object }) => {
    golfer = { ...golfer, ...init.body, updatedAt: 'v2' }
    return apiResult(200, golfer)
  }) as never)
})

// One client per test, without garbage-collection timers that outlive it.
let client: QueryClient
function Root() {
  return (
    <QueryClientProvider client={client}>
      <SessionProvider>
        <Slot />
      </SessionProvider>
    </QueryClientProvider>
  )
}

function renderProfile() {
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  })
  return renderRouter(
    { _layout: Root, 'member/profile': MemberProfile },
    { initialUrl: '/member/profile' },
  )
}

describe('member profile', () => {
  it('shows the profile and keeps sign out', async () => {
    await renderProfile()
    expect(await screen.findByDisplayValue('R. Ashby')).toBeTruthy()
    expect(screen.getByDisplayValue('12.4')).toBeTruthy()
    expect(await screen.findByText('Bethesda Country Club')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Save profile' }).props.accessibilityState.disabled,
    ).toBe(true)
  })

  it('saves name, handicap and a new home club', async () => {
    jest.useFakeTimers()
    try {
      await renderProfile()
      await fireEvent.changeText(await screen.findByLabelText('Name'), ' Robert Ashby ')
      await fireEvent.changeText(screen.getByLabelText('Handicap'), '+2')
      await fireEvent.press(await screen.findByRole('button', { name: 'Change' }))
      await fireEvent.changeText(screen.getByLabelText('Search clubs'), 'cong')
      await act(async () => jest.advanceTimersByTime(400))
      await fireEvent.press(await screen.findByRole('button', { name: 'Choose Congressional' }))
      expect(api.GET).toHaveBeenCalledWith('/clubs', {
        params: { query: { query: 'cong', limit: 10 } },
      })

      await fireEvent.press(screen.getByRole('button', { name: 'Save profile' }))
      expect(api.PATCH).toHaveBeenCalledWith('/golfers/me', {
        body: { name: 'Robert Ashby', handicap: -2, homeClubId: NEW_CLUB },
      })
      expect(await screen.findByText('Saved.')).toBeTruthy()
    } finally {
      jest.useRealTimers()
    }
  })

  it('clears the handicap and home club', async () => {
    await renderProfile()
    await fireEvent.changeText(await screen.findByLabelText('Handicap'), '')
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Save profile' }))
    expect(api.PATCH).toHaveBeenCalledWith('/golfers/me', {
      body: { name: 'R. Ashby', handicap: null, homeClubId: null },
    })
  })

  it('checks the form before saving', async () => {
    await renderProfile()
    await fireEvent.changeText(await screen.findByLabelText('Handicap'), '60')
    await fireEvent.press(screen.getByRole('button', { name: 'Save profile' }))
    expect(await screen.findByText('Handicap must be between +10 and 54.')).toBeTruthy()
    expect(api.PATCH).not.toHaveBeenCalled()
  })

  it('shows API errors', async () => {
    jest.mocked(api.PATCH).mockImplementation((() =>
      apiResult(400, {
        error: { code: 'validation_failed', message: 'x', details: [{ field: 'homeClubId' }] },
      })) as never)
    await renderProfile()
    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Rob')
    await fireEvent.press(screen.getByRole('button', { name: 'Save profile' }))
    expect(await screen.findByText(/can’t be your home club/)).toBeTruthy()
  })
})
