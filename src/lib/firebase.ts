import AsyncStorage from '@react-native-async-storage/async-storage'
import { getApp, getApps, initializeApp } from 'firebase/app'
import { type Auth, getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth'

import { config } from './config'

// Metro resolves firebase/auth to its React Native build ("react-native" export
// condition; tsconfig gets the matching types through expo's customConditions),
// which provides getReactNativePersistence. The session is kept in AsyncStorage
// so a signed-in user stays signed in across app restarts.

export const firebaseApp = getApps().length ? getApp() : initializeApp(config.firebase)

function createAuth(): Auth {
  try {
    return initializeAuth(firebaseApp, {
      persistence: getReactNativePersistence(AsyncStorage),
    })
  } catch {
    // initializeAuth throws if Auth already exists (e.g. after a Fast Refresh).
    return getAuth(firebaseApp)
  }
}

export const auth = createAuth()
