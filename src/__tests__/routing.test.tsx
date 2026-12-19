// The root layout's guard and GET /me routing, with fake Firebase and API.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import { onAuthStateChanged, signOut } from 'firebase/auth'

import { api } from '@/api'
import CaddieTabs from '@/app/caddie/_layout'
import CaddieProfile from '@/app/caddie/profile'
import Index from '@/app/index'
import RootLayout from '@/app/_layout'
import MemberTabs from '@/app/member/_layout'
import MemberProfile from '@/app/member/profile'
import OnboardingLayout from '@/app/onboarding/_layout'
import OnboardingChooseRole from '@/app/onboarding/index'
import CaddieOnboarding from '@/app/onboarding/caddie'
import MemberOnboarding from '@/app/onboarding/member'
import SignInLayout from '@/app/sign-in/_layout'
import ChooseRoleScreen from '@/app/sign-in/index'
import MemberSignIn from '@/app/sign-in/member'
import { auth } from '@/lib/firebase'
import { ACTIVE_ROLE_KEY } from '@/lib/session'
import { apiResult, fakeUser } from '@/testing/auth'

jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }))
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(() => Promise.resolve()),
}))
jest.mock('@/api', () => ({ api: { GET: jest.fn(), POST: jest.fn(), DELETE: jest.fn() } }))
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }))
jest.mock('@expo/vector-icons/Feather', () => 'Feather')
jest.mock('@/components/push-registration', () => ({ PushRegistration: () => null }))

const Blank = () => null
const golfer = { id: 'g1', name: 'Mr. Ashby' }
const caddie = { id: 'c1', name: 'Mr. Ashby' }

function me(profiles: { golfer?: object; caddie?: object }) {
  return {
    user: { id: 'u1', email: 'r.ashby@example.com', phone: null, createdAt: '', updatedAt: '' },
    roles: [],
    golfer: profiles.golfer ?? null,
    caddie: profiles.caddie ?? null,
    club: null,
  }
}

function signedIn(user: ReturnType<typeof fakeUser> | null) {
  ;(auth as { currentUser: unknown }).currentUser = user
  jest.mocked(onAuthStateChanged).mockImplementation((_auth, next) => {
    if (typeof next === 'function') next(user as never)
    return () => {}
  })
}

function meReturns(body: ReturnType<typeof me>) {
  jest.mocked(api.GET).mockImplementation((() => apiResult(200, body)) as never)
}

async function renderApp(initialUrl = '/') {
  await renderRouter(
    {
      _layout: RootLayout,
      index: Index,
      'sign-in/_layout': SignInLayout,
      'sign-in/index': ChooseRoleScreen,
      'sign-in/member': MemberSignIn,
      'onboarding/_layout': OnboardingLayout,
      'onboarding/index': OnboardingChooseRole,
      'onboarding/member': MemberOnboarding,
      'onboarding/caddie': CaddieOnboarding,
      'member/_layout': MemberTabs,
      'member/caddies': Blank,
      'member/find': Blank,
      'member/my-rounds': Blank,
      'member/profile': MemberProfile,
      'caddie/_layout': CaddieTabs,
      'caddie/home': Blank,
      'caddie/bookings': Blank,
      'caddie/events': Blank,
      'caddie/standing': Blank,
      'caddie/profile': CaddieProfile,
    },
    { initialUrl },
  )
}

beforeEach(async () => {
  jest.clearAllMocks()
  await AsyncStorage.clear()
})

describe('routing', () => {
  it('shows Choose role when signed out', async () => {
    signedIn(null)
    await renderApp('/member/caddies')
    expect(await screen.findByText('You’re not you without your caddie')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'I’m a member' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'I’m a caddie' })).toBeTruthy()
  })

  it('opens the member tabs for a golfer', async () => {
    signedIn(fakeUser())
    meReturns(me({ golfer }))
    await renderApp()
    expect(await screen.findByLabelText(/^Caddies, tab/)).toBeTruthy()
    expect(api.GET).toHaveBeenCalledWith('/me')
  })

  it('opens the caddie tabs for a caddie', async () => {
    signedIn(fakeUser())
    meReturns(me({ caddie }))
    await renderApp()
    expect(await screen.findByLabelText(/^Home, tab/)).toBeTruthy()
  })

  it('opens the last chosen role for someone with both profiles', async () => {
    await AsyncStorage.setItem(ACTIVE_ROLE_KEY, 'caddie')
    signedIn(fakeUser())
    meReturns(me({ golfer, caddie }))
    await renderApp()
    expect(await screen.findByLabelText(/^Home, tab/)).toBeTruthy()
  })

  it('asks for the profile when the chosen role has none', async () => {
    await AsyncStorage.setItem(ACTIVE_ROLE_KEY, 'caddie')
    signedIn(fakeUser())
    meReturns(me({ golfer }))
    await renderApp()
    expect(await screen.findByText('Join as a caddie')).toBeTruthy()
  })

  it('asks which profile to create when there is none', async () => {
    signedIn(fakeUser())
    meReturns(me({}))
    await renderApp()
    expect(await screen.findByText('You’re not you without your caddie')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
  })
})

describe('profile account section', () => {
  it('switches role for someone with both profiles', async () => {
    signedIn(fakeUser())
    meReturns(me({ golfer, caddie }))
    await renderApp('/member/profile')

    const button = await screen.findByRole('button', { name: 'Switch to caddie' })
    await fireEvent.press(button)

    expect(await screen.findByLabelText(/^Home, tab/)).toBeTruthy()
    expect(await AsyncStorage.getItem(ACTIVE_ROLE_KEY)).toBe('caddie')
  })

  it('offers to add the other profile', async () => {
    signedIn(fakeUser())
    meReturns(me({ golfer }))
    await renderApp('/member/profile')
    expect(await screen.findByRole('button', { name: 'Become a caddie' })).toBeTruthy()
    expect(screen.getByText('r.ashby@example.com')).toBeTruthy()
  })

  it('signs out', async () => {
    signedIn(fakeUser())
    meReturns(me({ golfer }))
    await renderApp('/member/profile')
    const button = await screen.findByRole('button', { name: 'Sign out' })
    await fireEvent.press(button)
    expect(signOut).toHaveBeenCalledWith(auth)
  })
})
