// Test helpers for the auth screens. Tests mock '@/lib/firebase',
// 'firebase/auth' and '@/api' themselves (jest.mock is per file).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Slot } from 'expo-router'
import type { ReactNode } from 'react'

import { SessionProvider } from '@/lib/session'

export type FakeUser = { uid: string; email: string; getIdToken: () => Promise<string> }

export const fakeUser = (email = 'r.ashby@example.com'): FakeUser => ({
  uid: 'uid-1',
  email,
  getIdToken: () => Promise.resolve('id-token'),
})

export function testQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

/** A root layout with the providers the auth screens need. */
export function ProvidersLayout() {
  return (
    <Providers>
      <Slot />
    </Providers>
  )
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={testQueryClient()}>
      <SessionProvider>{children}</SessionProvider>
    </QueryClientProvider>
  )
}

/** An openapi-fetch style result. */
export function apiResult(status: number, body?: unknown) {
  const ok = status < 400
  return Promise.resolve({
    data: ok ? body : undefined,
    error: ok ? undefined : body,
    response: { status },
  })
}
