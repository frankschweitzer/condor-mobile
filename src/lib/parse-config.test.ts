import { parseConfig, type RawEnv } from './parse-config'

const full: RawEnv = {
  EXPO_PUBLIC_API_BASE_URL: 'https://condor-api.example.test/',
  EXPO_PUBLIC_FIREBASE_API_KEY: 'key',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'condor-dev.firebaseapp.com',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'condor-dev',
  EXPO_PUBLIC_FIREBASE_APP_ID: '1:2:web:3',
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '2',
}

describe('parseConfig', () => {
  it('maps env vars and trims the trailing slash from the API base URL', () => {
    expect(parseConfig(full)).toEqual({
      apiBaseUrl: 'https://condor-api.example.test',
      firebase: {
        apiKey: 'key',
        authDomain: 'condor-dev.firebaseapp.com',
        projectId: 'condor-dev',
        appId: '1:2:web:3',
        messagingSenderId: '2',
      },
    })
  })

  it('names every missing or blank var', () => {
    expect(() =>
      parseConfig({
        ...full,
        EXPO_PUBLIC_FIREBASE_API_KEY: ' ',
        EXPO_PUBLIC_API_BASE_URL: undefined,
      }),
    ).toThrow('Missing env vars: EXPO_PUBLIC_API_BASE_URL, EXPO_PUBLIC_FIREBASE_API_KEY')
  })
})
