// Apply to clubs: search GET /clubs, apply with POST /clubs/{id}/affiliations.

import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import {
  type Affiliation,
  type ClubSummary,
  apiErrorMessage,
  useApplyToClub,
  useClubSearch,
  useMyAffiliations,
} from '@/lib/caddie/queries'
import { colors, fonts, spacing, type } from '@/theme'
import { BackLink, Button, Card, StateView, StatusBadge, screenStyles } from './ui'

/** The search text, settled for `ms` (so typing doesn't send a request per key). */
function useDebounced(value: string, ms = 300) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return settled
}

export function ApplyScreen() {
  const [text, setText] = useState('')
  const query = useDebounced(text.trim())
  const search = useClubSearch(query)
  const affiliations = useMyAffiliations()
  const byClub = new Map((affiliations.data ?? []).map((a) => [a.clubId, a]))
  const clubs = search.data?.pages.flatMap((p) => p.items) ?? []

  const back = () => (router.canGoBack() ? router.back() : router.replace('/caddie/home'))

  return (
    <SafeAreaView style={screenStyles.safe} edges={['top']}>
      <FlatList
        data={clubs}
        keyExtractor={(c) => c.id}
        contentContainerStyle={screenStyles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <View style={styles.header}>
            <BackLink label="Home" onPress={back} />
            <Text style={screenStyles.title} accessibilityRole="header">
              Apply to clubs
            </Text>
            <Text style={screenStyles.intro}>
              Find the clubs you caddie at. Each club approves its own caddies; once one does, you
              can set your availability there.
            </Text>
            <TextInput
              accessibilityLabel="Search clubs"
              placeholder="Club name, city or state"
              placeholderTextColor={colors.mutedForeground}
              value={text}
              onChangeText={setText}
              autoCorrect={false}
              returnKeyType="search"
              style={styles.search}
            />
          </View>
        }
        renderItem={({ item }) => <ClubResult club={item} affiliation={byClub.get(item.id)} />}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListEmptyComponent={
          <StateView
            loading={search.isPending}
            error={search.isError ? apiErrorMessage(search.error, 'Couldn’t load clubs.') : null}
            onRetry={() => void search.refetch()}
            empty={query ? `No clubs match “${query}”.` : 'No clubs yet.'}
          />
        }
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (search.hasNextPage && !search.isFetchingNextPage) void search.fetchNextPage()
        }}
        ListFooterComponent={search.isFetchingNextPage ? <StateView loading /> : undefined}
      />
    </SafeAreaView>
  )
}

function ClubResult({ club, affiliation }: { club: ClubSummary; affiliation?: Affiliation }) {
  const apply = useApplyToClub()
  const status = affiliation?.status
  const canApply = !status || status === 'removed'
  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={styles.name}>{club.name}</Text>
          <Text style={styles.address}>{club.address}</Text>
        </View>
        {canApply ? (
          <Button
            label={status === 'removed' ? 'Apply again' : 'Apply'}
            compact
            busy={apply.isPending}
            onPress={() => apply.mutate({ clubId: club.id })}
          />
        ) : (
          <StatusBadge status={status} />
        )}
      </View>
      {apply.isError ? (
        <Text style={styles.error} accessibilityRole="alert">
          {apiErrorMessage(apply.error, 'Couldn’t send your application. Try again.')}
        </Text>
      ) : null}
      {status === 'pending' ? (
        <Text style={styles.address}>Applied · waiting for the club to approve you.</Text>
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  header: { gap: spacing.md, paddingBottom: spacing.sm },
  search: {
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.foreground,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 26, color: colors.foreground },
  address: { ...type.body, fontSize: 14, color: colors.mutedForeground },
  error: { ...type.body, fontSize: 14, color: colors.destructive },
})
