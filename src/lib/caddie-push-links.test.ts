import * as Notifications from 'expo-notifications'

import { watchCaddieBookingTaps } from './caddie-push-links'

jest.mock('expo-device', () => ({ isDevice: true }))
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'bare' },
  ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
}))
jest.mock('expo-notifications', () => ({
  getLastNotificationResponse: jest.fn(),
  clearLastNotificationResponse: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(),
}))

const N = jest.mocked(Notifications)
const ID = '0b9c7a5e-3a52-4c1e-9f3c-2f1d1a6b7c8d'
const response = (data: object) => ({ notification: { request: { content: { data } } } }) as never

beforeEach(() => {
  jest.clearAllMocks()
  N.addNotificationResponseReceivedListener.mockReturnValue({ remove: jest.fn() } as never)
})

it('opens the request that launched the app', () => {
  N.getLastNotificationResponse.mockReturnValue(
    response({ type: 'booking.requested', bookingId: ID }),
  )
  const onLink = jest.fn()
  watchCaddieBookingTaps(onLink)
  expect(onLink).toHaveBeenCalledWith(`/caddie/bookings/${ID}`)
  expect(N.clearLastNotificationResponse).toHaveBeenCalled()
})

it('opens a request tapped later, and ignores other pushes', () => {
  N.getLastNotificationResponse.mockReturnValue(null)
  const onLink = jest.fn()
  const stop = watchCaddieBookingTaps(onLink)
  const listener = N.addNotificationResponseReceivedListener.mock.calls[0]![0]

  listener(response({ type: 'booking.accepted', bookingId: ID }))
  expect(onLink).not.toHaveBeenCalled()

  listener(response({ type: 'booking.requested', bookingId: ID }))
  expect(onLink).toHaveBeenCalledWith(`/caddie/bookings/${ID}`)

  stop()
  const subscription = N.addNotificationResponseReceivedListener.mock.results[0]!.value
  expect(subscription.remove).toHaveBeenCalled()
})
