import { useEffect, useRef } from 'react'

import { api } from '@/api'
import { useMe } from '@/lib/me'
import { registerForPush, watchPushToken } from '@/lib/push'
import { useSession } from '@/lib/session'

/**
 * Registers this device for push once per signed-in user, after GET /me has
 * created the user's row. Renders nothing. In Expo Go and simulators it
 * skips quietly (see src/lib/push.ts).
 */
export function PushRegistration() {
  const { user } = useSession()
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

  return null
}
