// Turns Firebase Auth errors into messages a golfer or caddie can act on.
// Firebase errors carry a stable `code` such as "auth/wrong-password".

const MESSAGES: Record<string, string> = {
  // With email enumeration protection on (the default for new projects),
  // a wrong password or unknown email both come back as invalid-credential.
  'auth/invalid-credential': 'That email and password don’t match. Check them and try again.',
  'auth/wrong-password': 'That password is wrong. Try again.',
  'auth/user-not-found': 'No account uses that email. Create an account instead.',
  'auth/email-already-in-use': 'An account already uses that email. Sign in instead.',
  'auth/weak-password': 'Choose a stronger password: at least 6 characters.',
  'auth/invalid-email': 'That doesn’t look like an email address.',
  'auth/missing-email': 'Enter your email.',
  'auth/missing-password': 'Enter your password.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/user-disabled': 'This account has been turned off. Contact Condor support.',
  'auth/network-request-failed': 'Can’t reach the server. Check your connection and try again.',
}

export const GENERIC_AUTH_ERROR = 'Something went wrong. Try again.'

export function authErrorCode(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code: unknown }).code
    if (typeof code === 'string') return code
  }
  return undefined
}

export function authErrorMessage(err: unknown): string {
  const code = authErrorCode(err)
  return (code && MESSAGES[code]) || GENERIC_AUTH_ERROR
}
