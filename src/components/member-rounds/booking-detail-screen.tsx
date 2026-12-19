// Member booking detail: GET /bookings/{id}, the actions its status allows,
// and the caddie review once the round is completed.

import Feather from '@expo/vector-icons/Feather'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { ApiError } from '@/api/errors'
import { colors, fonts, spacing, type } from '@/theme'
import {
  type Booking,
  type BookingAction,
  STATUS_LABEL,
  actionErrorMessage,
  allowedActions,
  useBooking,
  useBookingAction,
} from './bookings'
import { formatRate, formatTeeDay, formatTeeTime } from './format'
import { ReviewForm } from './review-form'
import { ErrorState, InlineError, Loading, MemberHeader, TextButton, memberStyles } from './ui'

const CONFIRM: Record<BookingAction, { title: string; body: string; button: string }> = {
  cancel: {
    title: 'Cancel this round?',
    body: 'Your caddie will be told the round is off.',
    button: 'Cancel round',
  },
  complete: {
    title: 'Mark the round complete?',
    body: 'This credits your caddie with the loop.',
    button: 'Mark complete',
  },
  'no-show': {
    title: 'Report a no-show?',
    body: 'Only do this if your caddie didn’t turn up for the round.',
    button: 'Report no-show',
  },
}

export function BookingDetailScreen({ id }: { id: string }) {
  const router = useRouter()
  const booking = useBooking(id)

  const back = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back to My rounds"
      hitSlop={12}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/member/my-rounds'))}
      style={styles.back}
    >
      <Feather name="chevron-left" size={22} color={colors.foreground} />
      <Text style={styles.backText}>My rounds</Text>
    </Pressable>
  )

  let body
  if (booking.isPending) body = <Loading label="Loading the round" />
  else if (booking.isError)
    body =
      booking.error instanceof ApiError && booking.error.status === 404 ? (
        <ErrorState message="This round couldn’t be found." onRetry={() => booking.refetch()} />
      ) : (
        <ErrorState
          message="Couldn’t load this round. Check your connection and try again."
          onRetry={() => booking.refetch()}
        />
      )
  else body = <Details booking={booking.data} />

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <MemberHeader eyebrow="Round" left={back} />
        {body}
      </ScrollView>
    </SafeAreaView>
  )
}

function Details({ booking }: { booking: Booking }) {
  const action = useBookingAction(booking.id)
  const [pending, setPending] = useState<BookingAction | null>(null)
  const allowed = allowedActions(booking)
  const zone = booking.club.timezone
  const rate = formatRate(booking.suggestedRateCents)

  function confirm(kind: BookingAction) {
    const c = CONFIRM[kind]
    action.reset()
    Alert.alert(c.title, c.body, [
      { text: 'Not now', style: 'cancel' },
      {
        text: c.button,
        style: kind === 'complete' ? 'default' : 'destructive',
        onPress: () => {
          setPending(kind)
          action.mutate(kind, { onSettled: () => setPending(null) })
        },
      },
    ])
  }

  return (
    <View style={styles.body}>
      <View style={styles.top}>
        <View style={styles.when}>
          <Text style={memberStyles.label}>{formatTeeDay(booking.teeTime, zone)}</Text>
          <Text style={styles.time}>{formatTeeTime(booking.teeTime, zone)}</Text>
        </View>
        {rate ? (
          <View style={styles.rateBox}>
            <Text style={memberStyles.label}>RATE</Text>
            <Text style={styles.rate}>{rate}</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.status} accessibilityLabel={`Status: ${STATUS_LABEL[booking.status]}`}>
        {STATUS_LABEL[booking.status].toUpperCase()}
      </Text>

      <View style={styles.facts}>
        <Fact label="Caddie" value={booking.caddie.name} />
        <Fact label="Club" value={booking.club.name} />
        <Fact label="Players" value={String(booking.players)} />
        {booking.notes ? <Fact label="Notes" value={booking.notes} /> : null}
      </View>
      {rate ? <Text style={styles.small}>Paid to your caddie directly</Text> : null}

      {allowed.cancel || allowed.complete || allowed.noShow ? (
        <View style={styles.actions}>
          {allowed.complete ? (
            <TextButton
              label="Mark round complete"
              tone="brand"
              onPress={() => confirm('complete')}
              busy={pending === 'complete'}
              disabled={action.isPending}
            />
          ) : null}
          {allowed.noShow ? (
            <TextButton
              label="Report caddie no-show"
              tone="destructive"
              onPress={() => confirm('no-show')}
              busy={pending === 'no-show'}
              disabled={action.isPending}
            />
          ) : null}
          {allowed.cancel ? (
            <TextButton
              label="Cancel round"
              onPress={() => confirm('cancel')}
              busy={pending === 'cancel'}
              disabled={action.isPending}
            />
          ) : null}
        </View>
      ) : null}
      <InlineError message={action.isError ? actionErrorMessage(action.error) : null} />

      {allowed.review ? (
        <>
          <View style={memberStyles.divider} />
          <ReviewForm bookingId={booking.id} caddieName={booking.caddie.name} />
        </>
      ) : null}
    </View>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={memberStyles.label}>{label.toUpperCase()}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: spacing.xl },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: -6 },
  backText: { fontFamily: fonts.sans, fontSize: 17, color: colors.foreground },
  body: { padding: spacing.lg, gap: spacing.lg },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  when: { gap: 6 },
  time: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 48, color: colors.foreground },
  rateBox: { gap: 6, alignItems: 'flex-end' },
  rate: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: colors.foreground },
  status: { ...type.label, color: colors.brand },
  facts: { gap: spacing.md },
  fact: { gap: 4 },
  factValue: { ...type.body, color: colors.foreground },
  small: { fontFamily: fonts.sans, fontSize: 14, color: colors.mutedForeground },
  actions: { gap: spacing.lg },
})
