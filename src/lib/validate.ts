// Client-side checks before calling Firebase or the API. Firebase still has
// the last word on email format and password strength.

import type { AppRole } from './roles'

export type SignInMode = 'signIn' | 'create'

export type SignInValues = { name: string; zipcode: string; email: string; password: string }

/** Same rule as condor-api's golfer zipcode: 12345 or 12345-6789. */
export const ZIPCODE = /^\d{5}(-\d{4})?$/

export function validateProfile(
  role: AppRole,
  values: Pick<SignInValues, 'name' | 'zipcode'>,
): string | null {
  if (!values.name) {
    return role === 'member' ? 'Enter your name as the club knows you.' : 'Enter your name.'
  }
  if (role === 'member' && !ZIPCODE.test(values.zipcode)) {
    return 'Enter a 5-digit ZIP code.'
  }
  return null
}

/** The first problem with the form, or null when it can be sent. */
export function validateSignIn(
  role: AppRole,
  mode: SignInMode,
  values: SignInValues,
): string | null {
  if (mode === 'create') {
    const profileProblem = validateProfile(role, values)
    if (profileProblem) return profileProblem
  }
  if (!values.email) return 'Enter your email.'
  if (!values.password) return 'Enter your password.'
  return null
}
