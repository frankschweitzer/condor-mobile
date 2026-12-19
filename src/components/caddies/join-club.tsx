// Join a club: search clubs (GET /clubs), request to join
// (POST /clubs/{id}/memberships) and see pending requests
// (GET /golfers/me/memberships).

import { useEffect, useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'

import {
  type ClubSummary,
  errorMessage,
  type GolferMembership,
  useClubSearch,
  useRequestToJoin,
} from '@/lib/member-caddies'
import { colors, fonts, radius, spacing } from '@/theme'
import { Button, Eyebrow, LoadMore, Loading, Message } from './ui'

type Props = {
  memberships: GolferMembership[]
  /** Shown above the search, e.g. why the member is here. */
  intro?: string
}

const SEARCH_DEBOUNCE_MS = 300

export function JoinClub({ memberships, intro }: Props) {
  const [text, setText] = useState('')
  const query = useDebounced(text, SEARCH_DEBOUNCE_MS)
  const search = useClubSearch(query)
  const join = useRequestToJoin()
  const [joinError, setJoinError] = useState<string | null>(null)

  const pending = memberships.filter((m) => m.status === 'pending')
  const byClub = new Map(memberships.map((m) => [m.clubId, m]))
  const clubs = search.data?.pages.flatMap((p) => p.items) ?? []

  function requestToJoin(club: ClubSummary) {
    setJoinError(null)
    join.mutate(club.id, {
      onError: () => setJoinError(`Couldn’t send your request to ${club.name}. Try again.`),
    })
  }

  return (
    <View style={styles.wrap}>
      {pending.length ? (
        <View style={styles.section}>
          <Eyebrow>PENDING REQUESTS</Eyebrow>
          {pending.map((m) => (
            <View key={m.id} style={styles.row} testID={`pending-${m.clubId}`}>
              <View style={styles.rowText}>
                <Text style={styles.clubName}>{m.club.name}</Text>
                <Text style={styles.meta}>Waiting for the club to approve you</Text>
              </View>
              <StatusPill label="Pending" />
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={styles.title} accessibilityRole="header">
          Join a club
        </Text>
        <Text style={styles.body}>
          {intro ??
            'Find your club and ask to join. You can book caddies once the club approves you.'}
        </Text>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Search by club name or city"
          placeholderTextColor={colors.mutedForeground}
          accessibilityLabel="Search clubs"
          autoCorrect={false}
          returnKeyType="search"
          style={styles.input}
        />
        {joinError ? (
          <Text style={styles.error} accessibilityRole="alert">
            {joinError}
          </Text>
        ) : null}
      </View>

      {search.isPending ? (
        <Loading label="Loading clubs" />
      ) : search.isError ? (
        <Message
          tone="error"
          title="Couldn’t load clubs"
          body={errorMessage(search.error, 'Check your connection and try again.')}
          action={{ label: 'Try again', onPress: () => search.refetch() }}
        />
      ) : clubs.length === 0 ? (
        <Message
          title="No clubs found"
          body={query.trim() ? `Nothing matches “${query.trim()}”.` : 'No clubs are on Condor yet.'}
        />
      ) : (
        <View style={styles.section}>
          {clubs.map((club) => (
            <ClubRow
              key={club.id}
              club={club}
              membership={byClub.get(club.id)}
              busy={join.isPending && join.variables === club.id}
              onJoin={() => requestToJoin(club)}
            />
          ))}
          <LoadMore
            visible={!!search.hasNextPage}
            busy={search.isFetchingNextPage}
            onPress={() => search.fetchNextPage()}
          />
        </View>
      )}
    </View>
  )
}

function ClubRow({
  club,
  membership,
  busy,
  onJoin,
}: {
  club: ClubSummary
  membership: GolferMembership | undefined
  busy: boolean
  onJoin: () => void
}) {
  return (
    <View style={styles.row} testID={`club-${club.id}`}>
      <View style={styles.rowText}>
        <Text style={styles.clubName}>{club.name}</Text>
        <Text style={styles.meta}>{club.address}</Text>
      </View>
      {membership?.status === 'active' ? (
        <StatusPill label="Member" />
      ) : membership?.status === 'pending' ? (
        <StatusPill label="Pending" />
      ) : membership?.status === 'revoked' ? (
        <StatusPill label="Not approved" />
      ) : (
        <View style={styles.joinButton}>
          <Button
            label="Request to join"
            onPress={onJoin}
            busy={busy}
            accessibilityLabel={`Request to join ${club.name}`}
          />
        </View>
      )}
    </View>
  )
}

function StatusPill({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillText}>{label}</Text>
    </View>
  )
}

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  section: { gap: 12 },
  title: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: colors.foreground },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: colors.mutedForeground },
  input: {
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.foreground,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
  },
  error: { fontFamily: fonts.sans, fontSize: 15, color: colors.destructive },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  clubName: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.foreground },
  meta: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 19, color: colors.mutedForeground },
  joinButton: { flexDirection: 'row', width: 150 },
  pill: {
    backgroundColor: colors.muted,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.foreground },
})
