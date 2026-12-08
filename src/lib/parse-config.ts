// Pure parsing of the EXPO_PUBLIC_* env (see config.ts), separate so tests
// can import it without a real env.

export type Config = {
  apiBaseUrl: string
  firebase: {
    apiKey: string
    authDomain: string
    projectId: string
    appId: string
    messagingSenderId: string
  }
}

export type RawEnv = Record<string, string | undefined>

const REQUIRED = [
  'EXPO_PUBLIC_API_BASE_URL',
  'EXPO_PUBLIC_FIREBASE_API_KEY',
  'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  'EXPO_PUBLIC_FIREBASE_APP_ID',
  'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
] as const

/** Validates the raw env and fails fast with the names of missing vars. */
export function parseConfig(raw: RawEnv): Config {
  const missing = REQUIRED.filter((name) => !raw[name]?.trim())
  if (missing.length) {
    throw new Error(`Missing env vars: ${missing.join(', ')}. See README (Environment).`)
  }
  const get = (name: (typeof REQUIRED)[number]) => (raw[name] as string).trim()
  return {
    apiBaseUrl: get('EXPO_PUBLIC_API_BASE_URL').replace(/\/+$/, ''),
    firebase: {
      apiKey: get('EXPO_PUBLIC_FIREBASE_API_KEY'),
      authDomain: get('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'),
      projectId: get('EXPO_PUBLIC_FIREBASE_PROJECT_ID'),
      appId: get('EXPO_PUBLIC_FIREBASE_APP_ID'),
      messagingSenderId: get('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'),
    },
  }
}
