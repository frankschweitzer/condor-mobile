// Tapping a caddie booking push (a new request, MOB-5) opens that booking.

import { caddiePushLink } from '@/lib/caddie-bookings'
import { pushUnsupportedReason } from '@/lib/push'

type NotificationsModule = typeof import('expo-notifications')
type Href = NonNullable<ReturnType<typeof caddiePushLink>>
type Response = { notification: { request: { content: { data?: unknown } } } }

// Required lazily, like src/lib/push.ts, so Expo Go never loads the module.
const loadNotifications = (): NotificationsModule =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('expo-notifications')

export function linkFromResponse(response: Response | null): Href | null {
  return response ? caddiePushLink(response.notification.request.content.data) : null
}

/**
 * Calls `onLink` with the booking route when the user taps a caddie booking
 * push: now (the tap that launched the app) and on later taps. Returns an
 * unsubscribe function; a no-op where push is unsupported.
 */
export function watchCaddieBookingTaps(onLink: (href: Href) => void): () => void {
  if (pushUnsupportedReason()) return () => {}
  let Notifications: NotificationsModule
  try {
    Notifications = loadNotifications()
  } catch {
    return () => {}
  }
  const handle = (response: Response | null) => {
    const href = linkFromResponse(response)
    if (!href) return
    onLink(href)
    Notifications.clearLastNotificationResponse()
  }
  handle(Notifications.getLastNotificationResponse())
  const subscription = Notifications.addNotificationResponseReceivedListener(handle)
  return () => subscription.remove()
}
