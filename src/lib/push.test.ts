import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants, { ExecutionEnvironment } from 'expo-constants'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

import type { ApiClient } from '@/api/client'
import { PUSH_TOKEN_KEY, registerForPush, unregisterPush } from './push'

jest.mock('expo-device', () => ({ isDevice: true }))
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'bare' },
  ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
}))
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getDevicePushTokenAsync: jest.fn(),
}))

const N = jest.mocked(Notifications)
const FCM_TOKEN = 'fcm-token-abcdefghijklmnopqrstuvwxyz:123'

function fakeClient() {
  return {
    POST: jest.fn(() => Promise.resolve({ data: {}, error: undefined, response: { status: 201 } })),
    DELETE: jest.fn(() => Promise.resolve({ response: { status: 204 } })),
  }
}
const asClient = (c: ReturnType<typeof fakeClient>) => c as unknown as ApiClient

function setPlatform(os: 'ios' | 'android') {
  Object.defineProperty(Platform, 'OS', { get: () => os, configurable: true })
}

beforeEach(async () => {
  jest.clearAllMocks()
  await AsyncStorage.clear()
  setPlatform('android')
  ;(Constants as { executionEnvironment: string }).executionEnvironment = ExecutionEnvironment.Bare
  ;(Device as { isDevice: boolean }).isDevice = true
  N.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as never)
  N.getDevicePushTokenAsync.mockResolvedValue({ type: 'android', data: FCM_TOKEN })
})

describe('registerForPush', () => {
  it('registers the Android FCM token and remembers it', async () => {
    const client = fakeClient()

    const result = await registerForPush(asClient(client))

    expect(result).toEqual({ status: 'registered', token: FCM_TOKEN })
    expect(N.setNotificationChannelAsync).toHaveBeenCalled()
    expect(client.POST).toHaveBeenCalledWith('/me/device-tokens', {
      body: { token: FCM_TOKEN, platform: 'android' },
    })
    expect(await AsyncStorage.getItem(PUSH_TOKEN_KEY)).toBe(FCM_TOKEN)
  })

  it('asks for permission and skips when the user says no', async () => {
    N.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true } as never)
    N.requestPermissionsAsync.mockResolvedValue({ granted: false } as never)
    const client = fakeClient()

    expect(await registerForPush(asClient(client))).toEqual({ status: 'skipped', reason: 'denied' })
    expect(N.requestPermissionsAsync).toHaveBeenCalled()
    expect(client.POST).not.toHaveBeenCalled()
  })

  it('skips in Expo Go without touching expo-notifications', async () => {
    ;(Constants as { executionEnvironment: string }).executionEnvironment =
      ExecutionEnvironment.StoreClient
    const client = fakeClient()

    expect(await registerForPush(asClient(client))).toEqual({
      status: 'skipped',
      reason: 'expo-go',
    })
    expect(N.getPermissionsAsync).not.toHaveBeenCalled()
  })

  it('skips on simulators', async () => {
    ;(Device as { isDevice: boolean }).isDevice = false
    expect(await registerForPush(asClient(fakeClient()))).toEqual({
      status: 'skipped',
      reason: 'simulator',
    })
  })

  it('does not send an iOS APNs token, which FCM would reject', async () => {
    setPlatform('ios')
    N.getDevicePushTokenAsync.mockResolvedValue({ type: 'ios', data: 'a1b2c3' })
    const client = fakeClient()

    expect(await registerForPush(asClient(client))).toEqual({
      status: 'skipped',
      reason: 'not-fcm',
    })
    expect(client.POST).not.toHaveBeenCalled()
  })

  it('reports a failure instead of throwing', async () => {
    N.getDevicePushTokenAsync.mockRejectedValue(new Error('no google-services.json'))
    const result = await registerForPush(asClient(fakeClient()))
    expect(result.status).toBe('failed')
  })
})

describe('unregisterPush', () => {
  it('deletes the remembered token and forgets it', async () => {
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, FCM_TOKEN)
    const client = fakeClient()

    await unregisterPush(asClient(client))

    expect(client.DELETE).toHaveBeenCalledWith('/me/device-tokens/{token}', {
      params: { path: { token: FCM_TOKEN } },
    })
    expect(await AsyncStorage.getItem(PUSH_TOKEN_KEY)).toBeNull()
  })

  it('does nothing when no token was registered', async () => {
    const client = fakeClient()
    await unregisterPush(asClient(client))
    expect(client.DELETE).not.toHaveBeenCalled()
  })
})
