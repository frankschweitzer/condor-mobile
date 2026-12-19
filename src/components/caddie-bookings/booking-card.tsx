// One booking on the caddie Bookings tab (Figma 15:224), with what the
// caddie can do at its status. Figma's "Cancel round" and "Report member
// no-show" are left out: today's API lets only golfers cancel and only
// golfers or clubs mark a no-show. The ref code needs API-ACT-1.
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native'

import {
  bookingErrorMessage,
  checkInOpensAt,
  formatClubTime,
  formatDayLabel,
  formatRate,
  formatTimeLeft,
  isCheckInOpen,
  STATUS_LABEL,
  type Booking,
} from '@/lib/caddie-bookings'
import { useBookingAction, useReviewed, type BookingAction } from '@/lib/caddie-bookings-queries'
import { colors, fonts, spacing, type } from '@/theme'
import { ActionButton, ErrorText, TextLink } from './ui'

type Props = {
  booking: Booking
  now: number
  /** Opens the booking (the list links to its detail screen). */
  onOpen?: () => void
  /** Shown for a completed round with no review yet (the list opens the detail). */
  onReview?: () => void
}

export function BookingCard({ booking, now, onOpen, onReview }: Props) {
  const tz = booking.club.timezone
  const rate = formatRate(booking.suggestedRateCents)

  const summary = (
    <>
      <View style={styles.top}>
        <View style={styles.when}>
          <Text style={styles.label}>{formatDayLabel(booking.teeTime, tz)}</Text>
          <Text style={styles.time}>{formatClubTime(booking.teeTime, tz)}</Text>
        </View>
        {rate ? (
          <View style={styles.rate}>
            <Text style={styles.label}>YOUR RATE</Text>
            <Text style={styles.rateValue}>{rate}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.club}>{booking.club.name}</Text>
      <Text style={styles.golfer}>
        {booking.golfer.name}
        {booking.players > 1 ? ` · ${booking.players} players` : ''}
      </Text>
    </>
  )

  return (
    <View style={styles.card} testID={`booking-${booking.id}`}>
      {onOpen ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens the booking"
          onPress={onOpen}
          style={styles.summary}
        >
          {summary}
        </Pressable>
      ) : (
        <View style={styles.summary}>{summary}</View>
      )}
      <BookingActions booking={booking} now={now} onReview={onReview} />
    </View>
  )
}

const CONFIRM: Partial<Record<BookingAction, { title: string; message: string; button: string }>> =
  {
    decline: {
      title: 'Decline this request?',
      message: 'The golfer will be told to pick another caddie.',
      button: 'Decline',
    },
    complete: {
      title: 'Mark the round complete?',
      message: 'Do this once the round is over.',
      button: 'Mark complete',
    },
  }

function BookingActions({
  booking,
  now,
  onReview,
}: {
  booking: Booking
  now: number
  onReview?: () => void
}) {
  const action = useBookingAction(booking.id)
  const reviewed = useReviewed(booking.id)
  const tz = booking.club.timezone
  const busy = action.isPending ? action.variables : undefined

  const run = (name: BookingAction) => {
    const confirm = CONFIRM[name]
    if (!confirm) return action.mutate(name)
    Alert.alert(confirm.title, confirm.message, [
      { text: 'Not now', style: 'cancel' },
      {
        text: confirm.button,
        style: name === 'decline' ? 'destructive' : 'default',
        onPress: () => action.mutate(name),
      },
    ])
  }

  const error = action.isError ? <ErrorText>{bookingErrorMessage(action.error)}</ErrorText> : null

  switch (booking.status) {
    case 'requested': {
      const left = formatTimeLeft(booking.expiresAt, now)
      const expired = !!booking.expiresAt && !left
      return (
        <View style={styles.actions}>
          <Text style={[styles.note, expired && styles.noteWarn]}>
            {expired
              ? 'This request has expired.'
              : left
                ? `Respond within ${left}`
                : 'Waiting for your answer'}
          </Text>
          <View style={styles.row}>
            <ActionButton
              label="Decline"
              variant="outline"
              busy={busy === 'decline'}
              disabled={action.isPending}
              onPress={() => run('decline')}
            />
            <ActionButton
              label="Accept"
              busy={busy === 'accept'}
              disabled={action.isPending || expired}
              onPress={() => run('accept')}
            />
          </View>
          {error}
        </View>
      )
    }
    case 'confirmed': {
      const open = isCheckInOpen(booking, now)
      return (
        <View style={styles.actions}>
          {open ? null : (
            <Text style={styles.note}>
              Check-in opens at {formatClubTime(checkInOpensAt(booking), tz)}
            </Text>
          )}
          <View style={styles.row}>
            <ActionButton
              label="Check in"
              busy={busy === 'check-in'}
              disabled={!open}
              onPress={() => run('check-in')}
            />
          </View>
          {error}
        </View>
      )
    }
    case 'checked_in':
      return (
        <View style={styles.actions}>
          <Text style={styles.note}>Checked in. Mark the round complete when you finish.</Text>
          <View style={styles.row}>
            <ActionButton
              label="Mark complete"
              busy={busy === 'complete'}
              onPress={() => run('complete')}
            />
          </View>
          {error}
        </View>
      )
    case 'completed':
      return (
        <View style={styles.actions}>
          <Text style={styles.note}>{STATUS_LABEL.completed}</Text>
          {onReview && !reviewed ? <TextLink label="Review golfer" onPress={onReview} /> : null}
        </View>
      )
    default:
      return (
        <View style={styles.actions}>
          <Text style={styles.note}>{STATUS_LABEL[booking.status]}</Text>
        </View>
      )
  }
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  summary: { gap: spacing.sm + 4 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  when: { gap: 6, flexShrink: 1 },
  rate: { gap: 6, alignItems: 'flex-end' },
  label: { ...type.label, fontFamily: fonts.sans, letterSpacing: 2, color: colors.mutedForeground },
  time: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 48, color: colors.foreground },
  rateValue: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: colors.foreground },
  club: { ...type.body, color: colors.foreground },
  golfer: { ...type.body, color: colors.mutedForeground },
  actions: { gap: spacing.sm + 4 },
  row: { flexDirection: 'row', gap: spacing.sm + 4 },
  note: { ...type.body, fontSize: 14, color: colors.mutedForeground },
  noteWarn: { color: colors.destructive },
})
