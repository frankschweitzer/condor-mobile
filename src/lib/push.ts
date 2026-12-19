// Push notification registration.
//
// condor-api sends pushes through Firebase Cloud Messaging, so it needs an FCM
// registration token (POST /me/device-tokens). expo-notifications'
// getDevicePushTokenAsync() returns:
//   - Android: an FCM token. Needs a dev build with google-services.json
//     (GOOGLE_SERVICES_JSON, see app.config.ts and the README).
//   - iOS: a raw APNs token, which FCM does not accept. Getting an FCM token on
//     iOS needs the Firebase iOS SDK (@react-native-firebase/messaging) and an
//     iOS app in Firebase, so iOS asks for permission but does not register yet.
// Expo Go has no remote push (removed in SDK 53), so everything is skipped
// there; simulators can't receive remote pushes either. Registration never
// throws: it reports what happened so the app can carry on.

import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants, { ExecutionEnvironment } from 'expo-constants'
import * as Device from 'expo-device'
import { Platform } from 'react-native'

import type { ApiClient } from '@/api/client'

export const PUSH_TOKEN_KEY = 'condor.pushToken'
const ANDROID_CHANNEL_ID = 'default'

export type PushSkipReason =
  | 'expo-go' // Expo Go: no remote push since SDK 53
  | 'simulator' // simulators and emulators can't receive remote pushes
  | 'web'
  | 'denied' // the user said no (or said no before)
  | 'not-fcm' // iOS gives an APNs token; FCM needs the Firebase iOS SDK

export type PushResult =
  | { status: 'registered'; token: string }
  | { status: 'skipped'; reason: PushSkipReason }
  | { status: 'failed'; error: unknown }

/** Why push can't work in this runtime at all, or null if it might. */
export function pushUnsupportedReason(): PushSkipReason | null {
  if (Platform.OS === 'web') return 'web'
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return 'expo-go'
  if (!Device.isDevice) return 'simulator'
  return null
}

type NotificationsModule = typeof import('expo-notifications')

// Required lazily so Expo Go never loads the module (it warns there). A
// dynamic import() would do, but Jest can't run those without a VM flag.
const loadNotifications = async (): Promise<NotificationsModule> =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('expo-notifications')

async function ensurePermission(): Promise<boolean> {
  const Notifications = await loadNotifications()
  if (Platform.OS === 'android') {
    // Android 13+ shows the permission prompt only once a channel exists, and
    // the token needs one too.
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Bookings',
      importance: Notifications.AndroidImportance.HIGH,
    })
  }
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  if (!current.canAskAgain) return false
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  })
  return asked.granted
}

/** Sends a token to condor-api and remembers it for sign-out. */
export async function sendToken(client: ApiClient, token: string): Promise<void> {
  const { error, response } = await client.POST('/me/device-tokens', {
    body: { token, platform: Platform.OS === 'ios' ? 'ios' : 'android' },
  })
  if (error) throw new Error(`POST /me/device-tokens -> ${response.status}`)
  await AsyncStorage.setItem(PUSH_TOKEN_KEY, token)
}

/**
 * Asks for notification permission and registers this device's FCM token.
 * Safe to call on every sign-in: the API refreshes a token it already has.
 */
export async function registerForPush(client: ApiClient): Promise<PushResult> {
  const unsupported = pushUnsupportedReason()
  if (unsupported) return { status: 'skipped', reason: unsupported }
  try {
    const Notifications = await loadNotifications()
    // Show pushes that arrive while the app is open, too.
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    })
    if (!(await ensurePermission())) return { status: 'skipped', reason: 'denied' }
    const device = await Notifications.getDevicePushTokenAsync()
    if (device.type !== 'android' || typeof device.data !== 'string') {
      return { status: 'skipped', reason: 'not-fcm' }
    }
    await sendToken(client, device.data)
    return { status: 'registered', token: device.data }
  } catch (error) {
    return { status: 'failed', error }
  }
}

/**
 * Re-registers when FCM rotates the token. Returns an unsubscribe function
 * (a no-op where push is unsupported).
 */
export function watchPushToken(client: ApiClient): () => void {
  if (pushUnsupportedReason() || Platform.OS !== 'android') return () => {}
  let subscription: { remove(): void } | undefined
  let cancelled = false
  loadNotifications()
    .then((Notifications) => {
      if (cancelled) return
      subscription = Notifications.addPushTokenListener((device) => {
        if (device.type === 'android' && typeof device.data === 'string') {
          sendToken(client, device.data).catch(() => {})
        }
      })
    })
    .catch(() => {})
  return () => {
    cancelled = true
    subscription?.remove()
  }
}

/**
 * Unregisters this device's token (on sign-out, while still signed in).
 * Best effort: a failure must not block signing out.
 */
export async function unregisterPush(client: ApiClient): Promise<void> {
  const token = await AsyncStorage.getItem(PUSH_TOKEN_KEY)
  if (!token) return
  try {
    await client.DELETE('/me/device-tokens/{token}', { params: { path: { token } } })
  } catch {
    // Offline or the API is down. The API also drops tokens FCM rejects.
  }
  await AsyncStorage.removeItem(PUSH_TOKEN_KEY)
}
