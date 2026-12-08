import { authErrorMessage, GENERIC_AUTH_ERROR } from './auth-errors'

const fbError = (code: string) => Object.assign(new Error(code), { code })

describe('authErrorMessage', () => {
  it.each([
    ['auth/wrong-password', /password is wrong/],
    ['auth/invalid-credential', /don’t match/],
    ['auth/email-already-in-use', /already uses that email/],
    ['auth/weak-password', /stronger password/],
    ['auth/network-request-failed', /connection/],
  ])('explains %s', (code, message) => {
    expect(authErrorMessage(fbError(code))).toMatch(message)
  })

  it('falls back for unknown codes and non-Firebase errors', () => {
    expect(authErrorMessage(fbError('auth/something-new'))).toBe(GENERIC_AUTH_ERROR)
    expect(authErrorMessage(new Error('boom'))).toBe(GENERIC_AUTH_ERROR)
    expect(authErrorMessage(undefined)).toBe(GENERIC_AUTH_ERROR)
  })
})
