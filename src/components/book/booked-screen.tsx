// Booked (Figma 16:166): the request was sent. Shows the caddie, tee time and
// club, and how long the caddie has to respond, from the booking's
// expires_at (the club's response window), not a fixed 3 minutes.

import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { AppHeader, Button, Loading, Message } from '@/components/caddies/ui'
import { type Booking, useBooking } from '@/components/member-rounds/bookings'
import { formatRate, formatTeeTime } from '@/components/member-rounds/format'
import { firstName, timeLeft } from '@/lib/book-caddie'
import { useMe } from '@/lib/me'
import { errorMessage } from '@/lib/member-caddies'
import { colors, fonts, spacing } from '@/theme'

export function BookedScreen({ id }: { id: string }) {
  const me = useMe()
  const booking = useBooking(id)

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader name={me.data?.golfer?.name} />
      <ScrollView contentContainerStyle={styles.content}>
        {booking.isPending ? (
          <Loading label="Loading booking" />
        ) : booking.isError ? (
          <Message
            tone="error"
            title="Your request was sent"
            body={errorMessage(
              booking.error,
              'We couldn’t load its details. You’ll find it in My rounds.',
            )}
            action={{
              label: 'View my rounds',
              onPress: () => router.navigate('/member/my-rounds'),
            }}
          />
        ) : (
          <Booked booking={booking.data} />
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function Booked({ booking }: { booking: Booking }) {
  const now = useNow(15_000)
  const name = firstName(booking.caddie.name)
  const zone = booking.club.timezone
  const day = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: zone,
  }).format(new Date(booking.teeTime))
  const rate = formatRate(booking.suggestedRateCents)
  const settle = rate
    ? ` Settle the ${rate} rate with ${name} directly.`
    : ` Settle the rate with ${name} directly.`

  return (
    <View style={styles.body}>
      <View style={styles.rule} />
      <Text style={styles.title} accessibilityRole="header">
        {name} is booked
      </Text>
      <Text style={styles.meta}>
        {day} · {formatTeeTime(booking.teeTime, zone)} · {booking.club.name}
      </Text>
      <Text style={styles.text}>{statusText(booking, name, now) + settle}</Text>
      <View style={styles.hairline} />
      <View style={styles.row}>
        <Button label="View my rounds" onPress={() => viewRound(booking.id)} />
      </View>
    </View>
  )
}

/**
 * Opens the booking in My rounds, leaving the Caddies tab back on its list
 * (not on this screen) for the next visit.
 */
function viewRound(id: string) {
  if (router.canDismiss()) router.dismissAll()
  router.navigate(`/member/my-rounds/${id}`)
}

/** What happens next, from the booking's status and expires_at. */
export function statusText(
  booking: Pick<Booking, 'status' | 'expiresAt'>,
  name: string,
  now: number,
): string {
  switch (booking.status) {
    case 'requested': {
      const left = booking.expiresAt ? timeLeft(booking.expiresAt, now) : null
      if (booking.expiresAt && !left) return `${name} didn’t respond in time.`
      return left
        ? `${name} has been notified and has ${left} to accept.`
        : `${name} has been notified.`
    }
    case 'confirmed':
      return `${name} accepted your request.`
    case 'declined':
      return `${name} can’t make it this time.`
    case 'cancelled':
      return 'This request was cancelled.'
    default:
      return `${name} has your request.`
  }
}

/** The current time, refreshed every `ms`. */
function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(timer)
  }, [ms])
  return now
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingTop: spacing.xl },
  body: { gap: spacing.md },
  rule: { width: 48, height: 1, backgroundColor: colors.mutedForeground, opacity: 0.6 },
  title: { fontFamily: fonts.serif, fontSize: 44, lineHeight: 50, color: colors.foreground },
  meta: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: colors.mutedForeground },
  text: { fontFamily: fonts.sans, fontSize: 17, lineHeight: 26, color: colors.foreground },
  hairline: { height: 1, backgroundColor: colors.border },
  row: { flexDirection: 'row' },
})
