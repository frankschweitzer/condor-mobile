import { router, useLocalSearchParams } from 'expo-router'
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { BookingCard } from '@/components/caddie-bookings/booking-card'
import { BookingsHeader, LoadingState, MessageState } from '@/components/caddie-bookings/ui'
import { BOOKING_TABS, isBookingTab, type BookingTab } from '@/lib/caddie-bookings'
import { useCaddieBookings, useNow } from '@/lib/caddie-bookings-queries'
import { colors, spacing, type } from '@/theme'

const EMPTY: Record<BookingTab, { title: string; text: string }> = {
  requests: {
    title: 'No requests right now',
    text: 'New loop requests from golfers show up here.',
  },
  upcoming: { title: 'No upcoming rounds', text: 'Rounds you accept show up here.' },
  past: { title: 'No past rounds yet', text: 'Finished rounds show up here.' },
}

/** Caddie Bookings (Figma 15:224): Requests, Upcoming and Past. */
export default function CaddieBookings() {
  const params = useLocalSearchParams<{ tab?: string }>()
  const tab: BookingTab = isBookingTab(params.tab) ? params.tab : 'requests'
  const bookings = useCaddieBookings(tab)
  const now = useNow()

  const open = (id: string) => router.push(`/caddie/bookings/${id}`)

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={bookings.data ?? []}
        keyExtractor={(booking) => booking.id}
        renderItem={({ item }) => (
          <BookingCard
            booking={item}
            now={now}
            onOpen={() => open(item.id)}
            onReview={() => open(item.id)}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={bookings.isRefetching}
            onRefresh={() => void bookings.refetch()}
            tintColor={colors.brand}
          />
        }
        ListHeaderComponent={
          <>
            <BookingsHeader />
            <Text style={styles.title} accessibilityRole="header">
              Your rounds
            </Text>
            <View style={styles.tabs} accessibilityRole="tablist">
              {BOOKING_TABS.map(({ key, title }) => {
                const selected = key === tab
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    style={styles.tab}
                    onPress={() => router.setParams({ tab: key })}
                  >
                    <Text style={[styles.tabText, selected && styles.tabTextSelected]}>
                      {title}
                    </Text>
                    <View style={[styles.tabBar, selected && styles.tabBarSelected]} />
                  </Pressable>
                )
              })}
            </View>
          </>
        }
        ListEmptyComponent={
          bookings.isPending ? (
            <LoadingState />
          ) : bookings.isError ? (
            <MessageState
              title="Can’t load your bookings"
              text="Check your connection and try again."
              action={{ label: 'Try again', onPress: () => bookings.refetch() }}
            />
          ) : (
            <MessageState {...EMPTY[tab]} />
          )
        }
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  title: {
    ...type.heading,
    color: colors.foreground,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: { flex: 1, alignItems: 'center', paddingTop: spacing.md - 2, gap: spacing.md - 4 },
  tabText: { ...type.body, color: colors.mutedForeground },
  tabTextSelected: { color: colors.foreground },
  tabBar: { height: 2, width: 22, backgroundColor: 'transparent' },
  tabBarSelected: { backgroundColor: colors.gold },
})
