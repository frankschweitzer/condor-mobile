// A caddie's full profile: GET /caddies/{id}, GET /caddies/{id}/reviews,
// favorite / unfavorite, and Book (MOB-2's route) when opened from a tee time.
//
// Age, handicap and "trained at" show when set (MOB-9; never the birth date,
// which the API keeps from golfers). Hidden for the MVP: hometown.

import { router, useLocalSearchParams } from 'expo-router'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { BackLink } from '@/components/caddies/back-link'
import { CaddiePhoto, DetailRow, PersonalRows, StatStrip } from '@/components/caddies/caddie-card'
import { Button, caddieStyles, Eyebrow, LoadMore, Loading, Message } from '@/components/caddies/ui'
import {
  type CaddieReview,
  errorMessage,
  experienceText,
  formatRating,
  useCaddie,
  useCaddieReviews,
  useIsFavorite,
  useToggleFavorite,
} from '@/lib/member-caddies'
import { colors, fonts, radius, spacing } from '@/theme'

export default function CaddieProfileScreen() {
  const { id, clubId, teeTime } = useLocalSearchParams<{
    id: string
    clubId?: string
    teeTime?: string
  }>()
  const caddie = useCaddie(id)
  const reviews = useCaddieReviews(id)
  const favorite = useIsFavorite(id)
  const toggleFavorite = useToggleFavorite()
  const items = reviews.data?.pages.flatMap((p) => p.items) ?? []

  const back = () => (router.canGoBack() ? router.back() : router.replace('/member/caddies'))

  if (caddie.isPending || caddie.isError) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.content}>
          <BackLink onPress={back} />
          {caddie.isPending ? (
            <Loading label="Loading caddie" />
          ) : (
            <Message
              tone="error"
              title="Couldn’t load this caddie"
              body={errorMessage(caddie.error, 'Check your connection and try again.')}
              action={{ label: 'Try again', onPress: () => caddie.refetch() }}
            />
          )}
        </View>
      </SafeAreaView>
    )
  }

  const c = caddie.data
  const canBook = !!clubId && !!teeTime

  const header = (
    <View style={styles.header}>
      <BackLink onPress={back} />
      <View style={caddieStyles.card}>
        <CaddiePhoto
          name={c.name}
          photoUrl={c.photoUrl}
          favorite={favorite}
          onToggleFavorite={
            favorite === undefined
              ? undefined
              : () => toggleFavorite.mutate({ caddieId: c.id, favorite: !favorite })
          }
        />
        <StatStrip
          stats={[
            { label: 'RATING', value: formatRating(c.ratingAvg, c.ratingCount) },
            { label: 'REVIEWS', value: String(c.ratingCount) },
            { label: 'SEASONS', value: String(c.yearsExperience) },
          ]}
        />
        <View style={styles.details}>
          <DetailRow label="EXPERIENCE" value={experienceText(c.yearsExperience)} />
          <PersonalRows caddie={c} />
          {c.bio ? <DetailRow label="ABOUT" value={c.bio} /> : null}
        </View>
        {canBook ? (
          <View style={styles.actions}>
            <Button
              label="Book"
              accessibilityLabel={`Book ${c.name}`}
              onPress={() =>
                router.push({
                  pathname: '/member/caddies/book',
                  params: { caddieId: c.id, clubId, teeTime },
                })
              }
            />
          </View>
        ) : null}
      </View>
      <Eyebrow>REVIEWS</Eyebrow>
    </View>
  )

  function emptyReviews() {
    if (reviews.isPending) return <Loading label="Loading reviews" />
    if (reviews.isError) {
      return (
        <Message
          tone="error"
          title="Couldn’t load reviews"
          action={{ label: 'Try again', onPress: () => reviews.refetch() }}
        />
      )
    }
    return <Message title="No reviews yet" body={`${c.name} hasn’t been reviewed yet.`} />
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={items}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={header}
        ListEmptyComponent={emptyReviews()}
        renderItem={({ item }) => <ReviewRow review={item} />}
        ListFooterComponent={
          <LoadMore
            visible={!!reviews.hasNextPage}
            busy={reviews.isFetchingNextPage}
            onPress={() => reviews.fetchNextPage()}
          />
        }
      />
    </SafeAreaView>
  )
}

function ReviewRow({ review }: { review: CaddieReview }) {
  const date = new Date(review.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  return (
    <View style={styles.review} testID={`review-${review.id}`}>
      <View style={styles.reviewTop}>
        <Text style={styles.reviewer}>{review.reviewer.name}</Text>
        <Text style={styles.stars} accessibilityLabel={`${review.rating} out of 5 stars`}>
          {'★'.repeat(review.rating)}
          <Text style={styles.starsOff}>{'★'.repeat(Math.max(0, 5 - review.rating))}</Text>
        </Text>
      </View>
      {review.comment ? <Text style={styles.comment}>{review.comment}</Text> : null}
      <Text style={styles.date}>{date}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: 12 },
  header: { gap: spacing.md, marginBottom: 4 },
  details: { paddingHorizontal: spacing.sm, gap: 12, paddingBottom: spacing.sm },
  actions: { flexDirection: 'row', padding: spacing.sm, paddingTop: 0 },
  review: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
    gap: 6,
  },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewer: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.foreground },
  stars: { fontSize: 15, color: colors.gold, letterSpacing: 1 },
  starsOff: { color: colors.border },
  comment: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.foreground },
  date: { fontFamily: fonts.sans, fontSize: 13, color: colors.mutedForeground },
})
