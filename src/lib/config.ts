// App config from EXPO_PUBLIC_* env vars: .env (committed, dev) plus .env.local
// (local, gitignored). Expo replaces each `process.env.EXPO_PUBLIC_X` reference
// with its value at bundle time, so they must be read one by one, not by
// iterating process.env. See README (Environment).

import { parseConfig, type RawEnv } from './parse-config'

export type { Config } from './parse-config'

export function readEnv(): RawEnv {
  return {
    EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
    EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  }
}

export const config = parseConfig(readEnv())
