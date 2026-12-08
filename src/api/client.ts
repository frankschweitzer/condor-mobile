import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './schema'

/** Returns the signed-in user's Firebase ID token, or null when signed out. */
export type TokenSource = () => Promise<string | null>

/**
 * Adds `Authorization: Bearer <Firebase ID token>` when a user is signed in.
 * getIdToken() returns a cached token and refreshes it shortly before expiry.
 */
export function firebaseAuthMiddleware(getToken: TokenSource): Middleware {
  return {
    async onRequest({ request }) {
      const token = await getToken()
      if (token) request.headers.set('Authorization', `Bearer ${token}`)
      return request
    },
  }
}

/**
 * Typed condor-api client. The app calls Cloud Run directly (native apps need
 * no same-origin proxy), so baseUrl is the service root from config. The spec
 * has no `servers` entry, so the base URL is always set here.
 *
 * Note: POST /bookings returns the plain booking row (no nested club, caddie
 * or golfer), unlike the other booking endpoints (BookingView).
 */
export function createApiClient(
  getToken: TokenSource,
  options: { baseUrl: string; fetch?: typeof fetch },
) {
  const client = createClient<paths>(options)
  client.use(firebaseAuthMiddleware(getToken))
  return client
}

export type ApiClient = ReturnType<typeof createApiClient>
