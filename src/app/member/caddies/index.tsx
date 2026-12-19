// Member Caddies tab (Figma 16:2). No approved membership: join a club.
// Otherwise: club picker, day strip, tee time, then available caddies.
//
// Hidden for the MVP: "N on duty now" and the duty filter (API-CAD-1).

import { router } from 'expo-router'
import { type ReactElement, type ReactNode, useMemo, useState } from 'react'
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { CaddieCard } from '@/components/caddies/caddie-card'
import { JoinClub } from '@/components/caddies/join-club'
import { AppHeader, Chip, Eyebrow, LoadMore, Loading, Message } from '@/components/caddies/ui'
import { useMe } from '@/lib/me'
import {
  activeMemberships,
  type AvailableCaddie,
  errorMessage,
  type GolferMembership,
  useAvailableCaddies,
  useClub,
  useMyMemberships,
  useToggleFavorite,
} from '@/lib/member-caddies'
import { dayOptions, teeSlots, zonedInstant } from '@/lib/tee-times'
import { colors, fonts, spacing } from '@/theme'

export default function CaddiesScreen() {
  const me = useMe()
  const memberships = useMyMemberships()
  const name = me.data?.golfer?.name

  if (memberships.isPending) {
    return (
      <Screen name={name}>
        <Loading label="Loading your clubs" />
      </Screen>
    )
  }
  if (memberships.isError) {
    return (
      <Screen name={name}>
        <Message
          tone="error"
          title="Couldn’t load your clubs"
          body="Check your connection and try again."
          action={{ label: 'Try again', onPress: () => memberships.refetch() }}
        />
      </Screen>
    )
  }

  const active = activeMemberships(memberships.data)
  if (active.length === 0) {
    return (
      <Screen name={name} scroll>
        <JoinClub memberships={memberships.data} />
      </Screen>
    )
  }

  return (
    <CaddiesList
      name={name}
      memberships={active}
      homeClubId={me.data?.golfer?.homeClubId ?? null}
    />
  )
}

function Screen({
  name,
  scroll,
  children,
}: {
  name?: string
  scroll?: boolean
  children: ReactNode
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader name={name} />
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={styles.content}>{children}</View>
      )}
    </SafeAreaView>
  )
}

type ListProps = {
  name?: string
  memberships: GolferMembership[]
  homeClubId: string | null
}

function CaddiesList({ name, memberships, homeClubId }: ListProps) {
  const [now] = useState(() => new Date())
  const [pickedClubId, setClubId] = useState<string | null>(null)
  const clubId =
    memberships.find((m) => m.clubId === pickedClubId)?.clubId ??
    memberships.find((m) => m.clubId === homeClubId)?.clubId ??
    memberships[0]!.clubId
  const membership = memberships.find((m) => m.clubId === clubId)!

  const club = useClub(clubId)
  const timeZone = club.data?.timezone

  const days = useMemo(() => (timeZone ? dayOptions(now, timeZone) : []), [now, timeZone])
  const [pickedDate, setDate] = useState<string | null>(null)
  // Late in the day, today has no tee times left: start on tomorrow.
  const firstDay =
    days[0] && timeZone && teeSlots(days[0].date, now, timeZone).length === 0 ? days[1] : days[0]
  const date = days.find((d) => d.date === pickedDate)?.date ?? firstDay?.date

  const slots = useMemo(
    () => (date && timeZone ? teeSlots(date, now, timeZone) : []),
    [date, now, timeZone],
  )
  const [pickedMinutes, setMinutes] = useState<number | null>(null)
  const minutes = slots.find((s) => s.minutes === pickedMinutes)?.minutes ?? slots[0]?.minutes

  const teeTime =
    date && timeZone && minutes !== undefined
      ? zonedInstant(date, minutes, timeZone).toISOString()
      : undefined

  const caddies = useAvailableCaddies(clubId, teeTime)
  const toggleFavorite = useToggleFavorite()
  const items = caddies.data?.pages.flatMap((p) => p.items) ?? []

  const header = (
    <View style={styles.pickers}>
      {memberships.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {memberships.map((m) => (
            <Chip
              key={m.clubId}
              label={m.club.name}
              selected={m.clubId === clubId}
              onPress={() => setClubId(m.clubId)}
            />
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.clubLine}>
        <Text style={styles.clubName} numberOfLines={1}>
          {membership.club.name}
        </Text>
        <Text
          style={styles.joinLink}
          accessibilityRole="link"
          onPress={() => router.push('/member/caddies/join')}
        >
          Join another club
        </Text>
      </View>

      {club.isError ? (
        <Message
          tone="error"
          title="Couldn’t load this club"
          body={errorMessage(club.error, 'Check your connection and try again.')}
          action={{ label: 'Try again', onPress: () => club.refetch() }}
        />
      ) : null}

      {days.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {days.map((d) => (
            <Chip
              key={d.date}
              eyebrow={d.label}
              label={d.value}
              selected={d.date === date}
              onPress={() => setDate(d.date)}
              accessibilityLabel={d.label === 'NOW' ? 'Today' : `${d.label} ${d.value}`}
            />
          ))}
        </ScrollView>
      ) : null}

      {slots.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {slots.map((s) => (
            <Chip
              key={s.minutes}
              label={s.label}
              selected={s.minutes === minutes}
              onPress={() => setMinutes(s.minutes)}
              accessibilityLabel={`Tee time ${s.label}`}
            />
          ))}
        </ScrollView>
      ) : null}

      <Eyebrow>BOOK UP TO AN HOUR BEFORE YOUR TEE TIME</Eyebrow>
    </View>
  )

  function empty(): ReactElement | undefined {
    if (club.isPending || caddies.isLoading) return <Loading label="Loading caddies" />
    if (club.isError) return undefined
    if (!slots.length) {
      return (
        <Message title="No more tee times today" body="Pick another day to see who’s available." />
      )
    }
    if (caddies.isError) {
      return (
        <Message
          tone="error"
          title="Couldn’t load caddies"
          body={errorMessage(caddies.error, 'Check your connection and try again.')}
          action={{ label: 'Try again', onPress: () => caddies.refetch() }}
        />
      )
    }
    return (
      <Message
        title="No caddies available"
        body="Nobody is free for this tee time. Try another time or day."
      />
    )
  }

  function book(caddie: AvailableCaddie) {
    if (!teeTime) return
    router.push({
      pathname: '/member/caddies/book',
      params: { caddieId: caddie.id, clubId, teeTime },
    })
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader name={name} />
      <FlatList
        data={items}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        ListEmptyComponent={empty()}
        ItemSeparatorComponent={Separator}
        renderItem={({ item }) => (
          <CaddieCard
            caddie={item}
            clubName={membership.club.name}
            onViewProfile={() =>
              router.push({
                pathname: '/member/caddies/[id]',
                params: { id: item.id, clubId, ...(teeTime ? { teeTime } : {}) },
              })
            }
            onBook={() => book(item)}
            onToggleFavorite={() =>
              toggleFavorite.mutate({ caddieId: item.id, favorite: !item.favorite })
            }
          />
        )}
        ListFooterComponent={
          <LoadMore
            visible={!!caddies.hasNextPage}
            busy={caddies.isFetchingNextPage}
            onPress={() => caddies.fetchNextPage()}
          />
        }
      />
    </SafeAreaView>
  )
}

function Separator() {
  return <View style={styles.separator} />
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  list: { padding: spacing.lg, paddingTop: 20 },
  pickers: { gap: spacing.md, marginBottom: spacing.md },
  row: { gap: 8 },
  clubLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  clubName: {
    flex: 1,
    fontFamily: fonts.serif,
    fontSize: 26,
    lineHeight: 32,
    color: colors.foreground,
  },
  joinLink: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.brand2, marginLeft: 12 },
  separator: { height: spacing.lg },
})
