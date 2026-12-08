import { config } from '@/lib/config'
import { auth } from '@/lib/firebase'
import { createApiClient } from './client'

export const api = createApiClient(
  async () => (auth.currentUser ? auth.currentUser.getIdToken() : null),
  { baseUrl: config.apiBaseUrl },
)

export type { paths, components } from './schema'
