// Member My rounds tab (Figma 16:216): Upcoming / Past from GET /golfers/me/bookings.

import { useRouter } from 'expo-router'
import { useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { colors, fonts, spacing, type } from '@/theme'
import { type Booking, STATUS_LABEL, splitRounds, useMemberBookings } from './bookings'
import { formatRate, formatTeeDay, formatTeeTime } from './format'
import { EmptyState, ErrorState, Loading, MemberHeader, TextButton, memberStyles } from './ui'

type Tab = 'upcoming' | 'past'

export function MyRoundsScreen() {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('upcoming')
  const bookings = useMemberBookings()
  const { upcoming, past } = splitRounds(bookings.data ?? [])
  const rows = tab === 'upcoming' ? upcoming : past

  const header = (
    <View>
      <MemberHeader eyebrow="My rounds" />
      <View style={styles.intro}>
        <Text style={memberStyles.title} accessibilityRole="header">
          Your rounds
        </Text>
        <Segmented value={tab} onChange={setTab} />
      </View>
    </View>
  )

  let empty: React.JSX.Element
  if (bookings.isPending) empty = <Loading label="Loading your rounds" />
  else if (bookings.isError)
    empty = (
      <ErrorState
        message="Couldn’t load your rounds. Check your connection and try again."
        onRetry={() => bookings.refetch()}
      />
    )
  else if (tab === 'upcoming')
    empty = (
      <EmptyState
        title="No upcoming rounds"
        body="Book a caddie from the Caddies tab and your round will show here."
      />
    )
  else empty = <EmptyState title="No past rounds yet" />

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={bookings.isSuccess ? rows : []}
        keyExtractor={(b) => b.id}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <RoundRow booking={item} onPress={() => router.push(`/member/my-rounds/${item.id}`)} />
        )}
        ItemSeparatorComponent={() => <View style={memberStyles.divider} />}
        ListFooterComponent={
          bookings.hasNextPage ? (
            <View style={styles.more}>
              <TextButton
                label="Show more"
                onPress={() => bookings.fetchNextPage()}
                busy={bookings.isFetchingNextPage}
                tone="brand"
              />
            </View>
          ) : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={bookings.isRefetching && !bookings.isFetchingNextPage}
            onRefresh={() => void bookings.refetch()}
            tintColor={colors.brand}
          />
        }
      />
    </SafeAreaView>
  )
}

function Segmented({ value, onChange }: { value: Tab; onChange: (tab: Tab) => void }) {
  const options: { key: Tab; label: string }[] = [
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'past', label: 'Past' },
  ]
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.key === value
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(o.key)}
            style={styles.segment}
          >
            <Text style={[styles.segmentText, selected && styles.segmentSelected]}>{o.label}</Text>
            <View style={[styles.segmentBar, selected && styles.segmentBarSelected]} />
          </Pressable>
        )
      })}
    </View>
  )
}

/** One round: day, time, rate, caddie, club and status (Figma 16:228). */
function RoundRow({ booking, onPress }: { booking: Booking; onPress: () => void }) {
  const zone = booking.club.timezone
  const rate = formatRate(booking.suggestedRateCents)
  const day = formatTeeDay(booking.teeTime, zone)
  const time = formatTeeTime(booking.teeTime, zone)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${day} ${time}, ${booking.caddie.name}, ${booking.club.name}, ${STATUS_LABEL[booking.status]}`}
      accessibilityHint="Opens the round"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowTop}>
        <View style={styles.rowWhen}>
          <Text style={memberStyles.label}>{day}</Text>
          <Text style={styles.time}>{time}</Text>
        </View>
        {rate ? (
          <View style={styles.rowRate}>
            <Text style={memberStyles.label}>RATE</Text>
            <Text style={styles.rate}>{rate}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.caddie}>{booking.caddie.name}</Text>
      <Text style={styles.club}>{booking.club.name}</Text>
      <Text style={styles.status}>{STATUS_LABEL[booking.status]}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  intro: {
    paddingHorizontal: spacing.lg,
    paddingTop: 36,
    gap: spacing.lg,
    paddingBottom: spacing.sm,
  },
  segmented: {
    flexDirection: 'row',
    gap: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  segment: { paddingTop: spacing.sm, gap: spacing.sm },
  segmentText: { fontFamily: fonts.sans, fontSize: 16, color: colors.mutedForeground },
  segmentSelected: { color: colors.foreground, fontFamily: fonts.sansMedium },
  segmentBar: { height: 2, backgroundColor: 'transparent', marginBottom: -1 },
  segmentBarSelected: { backgroundColor: colors.gold },
  row: { paddingHorizontal: spacing.lg, paddingVertical: spacing.lg, gap: 10 },
  pressed: { backgroundColor: colors.muted },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between' },
  rowWhen: { gap: 6 },
  rowRate: { gap: 6, alignItems: 'flex-end' },
  time: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 48, color: colors.foreground },
  rate: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: colors.foreground },
  caddie: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.foreground },
  club: { ...type.body, color: colors.mutedForeground },
  status: { ...type.label, color: colors.brand },
  more: { padding: spacing.lg, alignItems: 'center' },
})
