import Feather from '@expo/vector-icons/Feather'
import { router, useLocalSearchParams } from 'expo-router'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { BookingCard } from '@/components/caddie-bookings/booking-card'
import { ReviewGolferForm } from '@/components/caddie-bookings/review-golfer-form'
import { LoadingState, MessageState } from '@/components/caddie-bookings/ui'
import { ApiError } from '@/api/errors'
import { tabForStatus } from '@/lib/caddie-bookings'
import { useCaddieBooking, useNow } from '@/lib/caddie-bookings-queries'
import { colors, spacing, type } from '@/theme'

/** One booking: a request opened from a push, or a round to check in or review. */
export default function CaddieBookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const booking = useCaddieBooking(id)
  const now = useNow()

  const back = () => {
    if (router.canGoBack()) router.back()
    else
      router.replace({
        pathname: '/caddie/bookings',
        params: booking.data ? { tab: tabForStatus(booking.data.status) } : {},
      })
  }

  const notFound =
    booking.error instanceof ApiError &&
    (booking.error.status === 404 || booking.error.status === 403)

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView keyboardShouldPersistTaps="handled">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to bookings"
            onPress={back}
            hitSlop={8}
            style={styles.back}
          >
            <Feather name="chevron-left" size={20} color={colors.foreground} />
            <Text style={styles.backText}>Bookings</Text>
          </Pressable>
          {booking.data ? (
            <>
              <BookingCard booking={booking.data} now={now} />
              {booking.data.notes ? <Text style={styles.notes}>“{booking.data.notes}”</Text> : null}
              {booking.data.status === 'completed' ? (
                <ReviewGolferForm
                  bookingId={booking.data.id}
                  golferName={booking.data.golfer.name}
                />
              ) : null}
            </>
          ) : booking.isPending ? (
            <LoadingState />
          ) : notFound ? (
            <MessageState
              title="Booking not found"
              text="It may have been reassigned or removed."
            />
          ) : (
            <MessageState
              title="Can’t load this booking"
              text="Check your connection and try again."
              action={{ label: 'Try again', onPress: () => booking.refetch() }}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg - 4,
    paddingVertical: spacing.md,
  },
  backText: { ...type.body, color: colors.foreground },
  notes: {
    ...type.body,
    color: colors.mutedForeground,
    fontStyle: 'italic',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
})
