import { fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
} from 'firebase/auth'

import { api } from '@/api'
import CaddieSignIn from '@/app/sign-in/caddie'
import MemberSignIn from '@/app/sign-in/member'
import { auth } from '@/lib/firebase'
import { apiResult, fakeUser, ProvidersLayout } from '@/testing/auth'

jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }))
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
}))
jest.mock('@/api', () => ({ api: { GET: jest.fn(), POST: jest.fn(), DELETE: jest.fn() } }))

const mockAuth = auth as { currentUser: unknown }
const firebaseError = (code: string) => Object.assign(new Error(code), { code })

function signInAs(user: ReturnType<typeof fakeUser>) {
  mockAuth.currentUser = user
  return { user } as never
}

beforeEach(() => {
  jest.clearAllMocks()
  mockAuth.currentUser = null
  jest.mocked(onAuthStateChanged).mockImplementation((_auth, next) => {
    if (typeof next === 'function') next(null)
    return () => {}
  })
})

async function renderScreen(role: 'member' | 'caddie') {
  await renderRouter(
    {
      _layout: ProvidersLayout,
      'sign-in/member': MemberSignIn,
      'sign-in/caddie': CaddieSignIn,
    },
    { initialUrl: `/sign-in/${role}` },
  )
}

async function press(label: string) {
  await fireEvent.press(screen.getByRole('button', { name: label }))
}

describe('member sign-in', () => {
  it('matches Figma: eyebrow, title, email, plus a password field', async () => {
    await renderScreen('member')
    expect(screen.getByText('MEMBER SIGN-IN')).toBeTruthy()
    expect(screen.getByText('Welcome back')).toBeTruthy()
    expect(screen.getByLabelText('Email')).toBeTruthy()
    expect(screen.getByLabelText('Password')).toBeTruthy()
    expect(screen.queryByLabelText('Name as the club knows you')).toBeNull()
  })

  it('signs in with email and password', async () => {
    jest
      .mocked(signInWithEmailAndPassword)
      .mockImplementation(() => Promise.resolve(signInAs(fakeUser())))
    await renderScreen('member')

    await fireEvent.changeText(screen.getByLabelText('Email'), ' r.ashby@example.com ')
    await fireEvent.changeText(screen.getByLabelText('Password'), 'secret-pw')
    await press('Sign in')

    expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
      auth,
      'r.ashby@example.com',
      'secret-pw',
    )
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows a clear error for a wrong password', async () => {
    jest
      .mocked(signInWithEmailAndPassword)
      .mockRejectedValue(firebaseError('auth/invalid-credential'))
    await renderScreen('member')

    await fireEvent.changeText(screen.getByLabelText('Email'), 'r.ashby@example.com')
    await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong')
    await press('Sign in')

    expect(screen.getByRole('alert')).toHaveTextContent(/email and password don’t match/)
  })

  it('creates an account and the golfer profile', async () => {
    jest
      .mocked(createUserWithEmailAndPassword)
      .mockImplementation(() => Promise.resolve(signInAs(fakeUser())))
    jest.mocked(api.POST).mockImplementation((() => apiResult(201, {})) as never)
    await renderScreen('member')

    await press('New to Condor? Create an account')
    await fireEvent.changeText(screen.getByLabelText('Name as the club knows you'), 'Mr. Ashby')
    await fireEvent.changeText(screen.getByLabelText('ZIP code'), '20817')
    await fireEvent.changeText(screen.getByLabelText('Email'), 'r.ashby@example.com')
    await fireEvent.changeText(screen.getByLabelText('Password'), 'long-enough')
    await press('Create account')

    expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(
      auth,
      'r.ashby@example.com',
      'long-enough',
    )
    expect(api.POST).toHaveBeenCalledWith('/golfers/me', {
      body: { name: 'Mr. Ashby', zipcode: '20817' },
    })
  })

  it.each([
    ['auth/email-already-in-use', /already uses that email/],
    ['auth/weak-password', /stronger password/],
  ])('explains %s when creating an account', async (code, message) => {
    jest.mocked(createUserWithEmailAndPassword).mockRejectedValue(firebaseError(code))
    await renderScreen('member')

    await press('New to Condor? Create an account')
    await fireEvent.changeText(screen.getByLabelText('Name as the club knows you'), 'Mr. Ashby')
    await fireEvent.changeText(screen.getByLabelText('ZIP code'), '20817')
    await fireEvent.changeText(screen.getByLabelText('Email'), 'r.ashby@example.com')
    await fireEvent.changeText(screen.getByLabelText('Password'), 'pw')
    await press('Create account')

    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(api.POST).not.toHaveBeenCalled()
  })

  it('checks the form before calling Firebase', async () => {
    await renderScreen('member')
    await press('New to Condor? Create an account')
    await fireEvent.changeText(screen.getByLabelText('Name as the club knows you'), 'Mr. Ashby')
    await fireEvent.changeText(screen.getByLabelText('ZIP code'), '208')
    await press('Create account')

    expect(screen.getByRole('alert')).toHaveTextContent(/ZIP code/)
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled()
  })

  it('lets the user retry a failed profile save without a second account', async () => {
    jest
      .mocked(createUserWithEmailAndPassword)
      .mockImplementation(() => Promise.resolve(signInAs(fakeUser())))
    jest
      .mocked(api.POST)
      .mockImplementationOnce((() => Promise.reject(new TypeError('Network'))) as never)
      .mockImplementationOnce((() => apiResult(201, {})) as never)
    await renderScreen('member')

    await press('New to Condor? Create an account')
    await fireEvent.changeText(screen.getByLabelText('Name as the club knows you'), 'Mr. Ashby')
    await fireEvent.changeText(screen.getByLabelText('ZIP code'), '20817')
    await fireEvent.changeText(screen.getByLabelText('Email'), 'r.ashby@example.com')
    await fireEvent.changeText(screen.getByLabelText('Password'), 'long-enough')
    await press('Create account')
    expect(screen.getByRole('alert')).toHaveTextContent(/Couldn’t save your profile/)

    await press('Create account')
    expect(createUserWithEmailAndPassword).toHaveBeenCalledTimes(1)
    expect(api.POST).toHaveBeenCalledTimes(2)
  })
})

describe('caddie sign-in', () => {
  it('matches Figma and creates a caddie profile with just a name', async () => {
    jest
      .mocked(createUserWithEmailAndPassword)
      .mockImplementation(() => Promise.resolve(signInAs(fakeUser('j@example.com'))))
    jest.mocked(api.POST).mockImplementation((() => apiResult(201, {})) as never)
    await renderScreen('caddie')

    expect(screen.getByText('CADDIE SIGN-IN')).toBeTruthy()
    expect(screen.getByText('For the caddies of private clubs')).toBeTruthy()

    await press('New to Condor? Create an account')
    expect(screen.queryByLabelText('ZIP code')).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Name'), 'James Calloway')
    await fireEvent.changeText(screen.getByLabelText('Email'), 'j@example.com')
    await fireEvent.changeText(screen.getByLabelText('Password'), 'long-enough')
    await press('Create account')

    expect(api.POST).toHaveBeenCalledWith('/caddies/me', { body: { name: 'James Calloway' } })
  })
})
