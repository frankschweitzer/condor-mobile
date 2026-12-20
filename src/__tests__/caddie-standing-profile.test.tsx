// Caddie Standing and Profile tabs (MOB-6), with fake Firebase and API.
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { onAuthStateChanged } from 'firebase/auth'

import { api } from '@/api'
import CaddieProfile from '@/app/caddie/profile'
import CaddieStanding from '@/app/caddie/standing'
import { auth } from '@/lib/firebase'
import { apiResult, fakeUser, ProvidersLayout } from '@/testing/auth'

jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }))
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(),
  signOut: jest.fn(() => Promise.resolve()),
}))
jest.mock('@/api', () => ({
  api: { GET: jest.fn(), POST: jest.fn(), PATCH: jest.fn(), DELETE: jest.fn() },
}))
// The native date picker, as a button that picks March 4, 1990.
jest.mock('@expo/ui/community/datetime-picker', () => {
  const { createElement } = jest.requireActual('react')
  const { Pressable, Text } = jest.requireActual('react-native')
  return {
    DateTimePicker: ({
      onValueChange,
      maximumDate,
    }: {
      onValueChange: (event: object, date: Date) => void
      maximumDate: Date
    }) =>
      createElement(
        Pressable,
        {
          accessibilityRole: 'button',
          accessibilityLabel: 'Pick March 4, 1990',
          onPress: () => onValueChange({ nativeEvent: {} }, new Date(1990, 2, 4, 12)),
        },
        createElement(Text, null, `max ${maximumDate.getFullYear()}`),
      ),
  }
})

const caddie = {
  id: 'c1',
  userId: 'u1',
  name: 'James Calloway',
  photoUrl: null,
  bio: 'Looped at Pebble for six summers.',
  yearsExperience: 6,
  ratingAvg: 4.75,
  ratingCount: 4,
  status: 'active',
  createdAt: '',
  updatedAt: '',
}

const me = (c: object | null = caddie) => ({
  user: { id: 'u1', email: 'j.calloway@example.com', phone: null, createdAt: '', updatedAt: '' },
  roles: ['caddie'],
  golfer: null,
  caddie: c,
  club: null,
})

const review = (id: string, comment: string | null, rating = 5) => ({
  id,
  rating,
  comment,
  createdAt: '2026-10-12T15:00:00Z',
  reviewer: { id: `g-${id}`, name: `Member ${id}`, photoUrl: null },
})

type Routes = Record<string, (opts: { params?: { query?: { offset?: number } } }) => unknown>

function apiGet(routes: Routes) {
  jest.mocked(api.GET).mockImplementation(((path: string, opts: never) => {
    const handler = routes[path]
    if (!handler) return apiResult(404, { code: 'not_found' })
    return handler(opts ?? {})
  }) as never)
}

const page = (items: unknown[], nextOffset: number | null = null) => ({
  items,
  page: { limit: 20, offset: 0, nextOffset },
})

beforeEach(() => {
  jest.clearAllMocks()
  const user = fakeUser('j.calloway@example.com')
  ;(auth as { currentUser: unknown }).currentUser = user
  jest.mocked(onAuthStateChanged).mockImplementation((_auth, next) => {
    if (typeof next === 'function') next(user as never)
    return () => {}
  })
})

function renderTab(tab: 'standing' | 'profile') {
  return renderRouter(
    {
      _layout: ProvidersLayout,
      'caddie/standing': CaddieStanding,
      'caddie/profile': CaddieProfile,
    },
    { initialUrl: `/caddie/${tab}` },
  )
}

describe('Standing', () => {
  it('shows rating, review count, loops completed and reviews', async () => {
    apiGet({
      '/me': () => apiResult(200, me()),
      '/caddies/{id}/reviews': () =>
        apiResult(
          200,
          page([review('r1', 'Reads greens better than I do.'), review('r2', null, 4)]),
        ),
      '/caddies/me/affiliations': () =>
        apiResult(200, page([{ loopsCompleted: 30 }, { loopsCompleted: 12 }])),
    })
    await renderTab('standing')

    expect(await screen.findByText('“Reads greens better than I do.”')).toBeTruthy()
    expect(screen.getByText('4.8')).toBeTruthy()
    expect(screen.getByText('From 4 reviews')).toBeTruthy()
    expect(await screen.findByText('42')).toBeTruthy()
    expect(screen.getByLabelText('4 out of 5 stars')).toBeTruthy()
    expect(screen.getAllByText('October 2026')).toHaveLength(2)
    expect(api.GET).toHaveBeenCalledWith('/caddies/{id}/reviews', {
      params: { path: { id: 'c1' }, query: { limit: 20, offset: 0 } },
    })
    // Hidden for the MVP (API-ACT-1).
    expect(screen.queryByText('RELIABILITY')).toBeNull()
  })

  it('shows an empty state before the first review', async () => {
    apiGet({
      '/me': () => apiResult(200, me({ ...caddie, ratingAvg: 0, ratingCount: 0 })),
      '/caddies/{id}/reviews': () => apiResult(200, page([])),
      '/caddies/me/affiliations': () => apiResult(200, page([])),
    })
    await renderTab('standing')

    expect(await screen.findByText(/No reviews yet\. Members can review you/)).toBeTruthy()
    expect(screen.getByText('—')).toBeTruthy()
    expect(screen.getByText('No reviews yet')).toBeTruthy()
  })

  it('offers a retry when reviews fail to load', async () => {
    let fail = true
    apiGet({
      '/me': () => apiResult(200, me()),
      '/caddies/{id}/reviews': () =>
        fail ? apiResult(500, { code: 'internal' }) : apiResult(200, page([review('r1', 'Great')])),
      '/caddies/me/affiliations': () => apiResult(200, page([])),
    })
    await renderTab('standing')

    await screen.findByText('Couldn’t load reviews.')
    fail = false
    await fireEvent.press(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('“Great”')).toBeTruthy()
  })

  it('loads the next page of reviews with Show more', async () => {
    apiGet({
      '/me': () => apiResult(200, me()),
      '/caddies/{id}/reviews': ({ params }) =>
        params?.query?.offset
          ? apiResult(200, page([review('r2', 'Second page')]))
          : apiResult(200, page([review('r1', 'First page')], 20)),
      '/caddies/me/affiliations': () => apiResult(200, page([])),
    })
    await renderTab('standing')

    await screen.findByText('“First page”')
    await fireEvent.press(screen.getByRole('button', { name: 'Show more reviews' }))
    expect(await screen.findByText('“Second page”')).toBeTruthy()
  })
})

describe('Profile', () => {
  it('shows name, bio, experience and the account block, without verification', async () => {
    apiGet({ '/me': () => apiResult(200, me()) })
    await renderTab('profile')

    expect(await screen.findByText('James Calloway')).toBeTruthy()
    expect(screen.getByText('Looped at Pebble for six summers.')).toBeTruthy()
    expect(screen.getByText('6 years')).toBeTruthy()
    expect(screen.getByLabelText('Profile photo placeholder')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add a member profile' })).toBeTruthy()
    expect(screen.queryByText(/verification/i)).toBeNull()
  })

  it('saves edits with PATCH /caddies/me and refetches /me', async () => {
    let current = me()
    apiGet({ '/me': () => apiResult(200, current) })
    jest.mocked(api.PATCH).mockImplementation(((_path: string, { body }: { body: object }) => {
      current = me({ ...caddie, ...body })
      return apiResult(200, current.caddie)
    }) as never)
    await renderTab('profile')

    await fireEvent.press(await screen.findByRole('button', { name: 'Edit profile' }))
    await fireEvent.changeText(
      screen.getByLabelText('Bio'),
      '  Ten years on the Monterey peninsula. ',
    )
    await fireEvent.changeText(screen.getByLabelText('Years of experience'), '10')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    expect(api.PATCH).toHaveBeenCalledWith('/caddies/me', {
      body: {
        name: 'James Calloway',
        bio: 'Ten years on the Monterey peninsula.',
        yearsExperience: 10,
        birthDate: null,
        handicap: null,
      },
    })
    expect(await screen.findByText('Ten years on the Monterey peninsula.')).toBeTruthy()
    expect(screen.getByText('10 years')).toBeTruthy()
    await waitFor(() =>
      expect(
        (jest.mocked(api.GET).mock.calls as unknown[][]).filter((c) => c[0] === '/me').length,
      ).toBeGreaterThan(1),
    )
  })

  it('shows birth date, handicap and trained at (read only)', async () => {
    apiGet({
      '/me': () =>
        apiResult(
          200,
          me({
            ...caddie,
            birthDate: '1990-03-04',
            age: 36,
            handicap: -1.5,
            trainedAt: 'Pinehurst Caddie Academy',
          }),
        ),
    })
    await renderTab('profile')

    expect(await screen.findByText('March 4, 1990')).toBeTruthy()
    expect(screen.getByText('+1.5')).toBeTruthy()
    expect(screen.getByText('TRAINED AT')).toBeTruthy()
    expect(screen.getByText('Pinehurst Caddie Academy')).toBeTruthy()

    await fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }))
    expect(screen.getByRole('button', { name: 'Birth date' })).toBeTruthy()
    expect(screen.getByDisplayValue('+1.5')).toBeTruthy()
    // Trained at is never an editable field.
    expect(screen.queryByLabelText(/trained at/i)).toBeNull()
    expect(screen.queryByDisplayValue('Pinehurst Caddie Academy')).toBeNull()
  })

  it('hides birth date, handicap and trained at when they are null', async () => {
    apiGet({
      '/me': () =>
        apiResult(
          200,
          me({ ...caddie, birthDate: null, age: null, handicap: null, trainedAt: null }),
        ),
    })
    await renderTab('profile')

    expect(await screen.findByText('James Calloway')).toBeTruthy()
    expect(screen.queryByText('BIRTH DATE')).toBeNull()
    expect(screen.queryByText('HANDICAP')).toBeNull()
    expect(screen.queryByText('TRAINED AT')).toBeNull()
  })

  it('sets birth date and handicap, never sending trainedAt', async () => {
    let current = me({ ...caddie, trainedAt: 'Bandon Dunes' })
    apiGet({ '/me': () => apiResult(200, current) })
    jest.mocked(api.PATCH).mockImplementation(((_path: string, { body }: { body: object }) => {
      current = me({ ...current.caddie, ...body })
      return apiResult(200, current.caddie)
    }) as never)
    await renderTab('profile')

    await fireEvent.press(await screen.findByRole('button', { name: 'Edit profile' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Birth date' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Pick March 4, 1990' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Done choosing birth date' }))
    await fireEvent.changeText(screen.getByLabelText('Handicap'), '+2')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    const { body } = (jest.mocked(api.PATCH).mock.calls as unknown[][])[0]![1] as { body: object }
    expect(body).toEqual({
      name: 'James Calloway',
      bio: 'Looped at Pebble for six summers.',
      yearsExperience: 6,
      birthDate: '1990-03-04',
      handicap: -2,
    })
    expect(body).not.toHaveProperty('trainedAt')
    expect(await screen.findByText('March 4, 1990')).toBeTruthy()
    expect(screen.getByText('+2')).toBeTruthy()
  })

  it('clears birth date and handicap with null', async () => {
    apiGet({ '/me': () => apiResult(200, me({ ...caddie, birthDate: '1990-03-04', handicap: 7 })) })
    jest.mocked(api.PATCH).mockImplementation((() => apiResult(200, caddie)) as never)
    await renderTab('profile')

    await fireEvent.press(await screen.findByRole('button', { name: 'Edit profile' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Clear birth date' }))
    await fireEvent.changeText(screen.getByLabelText('Handicap'), '')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    expect(api.PATCH).toHaveBeenCalledWith('/caddies/me', {
      body: expect.objectContaining({ birthDate: null, handicap: null }),
    })
  })

  it('rejects a handicap outside +10 to 54', async () => {
    apiGet({ '/me': () => apiResult(200, me()) })
    await renderTab('profile')

    await fireEvent.press(await screen.findByRole('button', { name: 'Edit profile' }))
    await fireEvent.changeText(screen.getByLabelText('Handicap'), '55')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Handicap must be between +10 and 54.')).toBeTruthy()
    expect(api.PATCH).not.toHaveBeenCalled()
  })

  it('checks the form before saving', async () => {
    apiGet({ '/me': () => apiResult(200, me()) })
    await renderTab('profile')

    await fireEvent.press(await screen.findByRole('button', { name: 'Edit profile' }))
    await fireEvent.changeText(screen.getByLabelText('Name'), '   ')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Enter your name.')).toBeTruthy()
    expect(api.PATCH).not.toHaveBeenCalled()
  })

  it('shows the API error and keeps the form open', async () => {
    apiGet({ '/me': () => apiResult(200, me()) })
    jest.mocked(api.PATCH).mockImplementation((() =>
      apiResult(400, {
        error: { code: 'validation_failed', message: 'x', details: [{ field: 'bio' }] },
      })) as never)
    await renderTab('profile')

    await fireEvent.press(await screen.findByRole('button', { name: 'Edit profile' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Check bio and try again.')).toBeTruthy()
    expect(screen.getByLabelText('Bio')).toBeTruthy()
  })

  it('offers a retry when the profile fails to load', async () => {
    apiGet({ '/me': () => apiResult(500, { code: 'internal' }) })
    await renderTab('profile')
    expect(await screen.findByText('Couldn’t load your profile.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
  })
})
