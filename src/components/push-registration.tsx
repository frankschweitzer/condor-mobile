import { router } from 'expo-router'
import { useEffect, useRef } from 'react'

import { api } from '@/api'
import { watchCaddieBookingTaps } from '@/lib/caddie-push-links'
import { useMe } from '@/lib/me'
import { registerForPush, watchPushToken } from '@/lib/push'
import { useSession } from '@/lib/session'

/**
 * Registers this device for push once per signed-in user, after GET /me has
 * created the user's row. Renders nothing. In Expo Go and simulators it
 * skips quietly (see src/lib/push.ts).
 */
export function PushRegistration() {
  const { user, setActiveRole } = useSession()
  const me = useMe()
  const registeredFor = useRef<string | null>(null)
  const uid = user?.uid
  const ready = !!me.data

  useEffect(() => {
    if (!uid || !ready || registeredFor.current === uid) return
    registeredFor.current = uid
    registerForPush(api).then((result) => {
      if (__DEV__ && result.status !== 'registered') {
        console.info('[push]', result.status === 'skipped' ? result.reason : result.error)
      }
    })
  }, [uid, ready])

  useEffect(() => (uid ? watchPushToken(api) : undefined), [uid])

  // MOB-5: tapping a caddie booking push opens it (once GET /me says they're a caddie).
  const isCaddie = !!me.data?.caddie
  useEffect(() => {
    if (!uid || !isCaddie) return
    return watchCaddieBookingTaps((href) => {
      setActiveRole('caddie').then(() => router.push(href))
    })
  }, [uid, isCaddie, setActiveRole])

  return null
}
