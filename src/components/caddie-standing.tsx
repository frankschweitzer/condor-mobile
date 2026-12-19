// Caddie Standing tab (MOB-6, Figma 15:295): member rating, loops completed
// and members' reviews. The reliability stat waits for API-ACT-1, so the
// right-hand stat shows loops completed instead.

import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import {
  type CaddieReview,
  formatRating,
  formatReviewMonth,
  reviewCountLabel,
  stars,
  useCaddieReviews,
  useLoopsCompleted,
} from '@/lib/caddie-standing'
import { useMe } from '@/lib/me'
import { colors, fonts, spacing, type } from '@/theme'
import { CaddieTabHeader, LoadError, Loading } from './caddie-screen'

export function CaddieStanding() {
  const me = useMe()
  const caddie = me.data?.caddie ?? null
  const reviews = useCaddieReviews(caddie?.id)
  const loops = useLoopsCompleted(!!caddie)

  const items = reviews.data?.pages.flatMap((p) => p.items) ?? []
  const refreshing =
    (me.isRefetching || reviews.isRefetching || loops.isRefetching) && !reviews.isFetchingNextPage

  function refresh() {
    void me.refetch()
    void reviews.refetch()
    void loops.refetch()
  }

  if (me.isPending) {
    return (
      <Shell>
        <CaddieTabHeader eyebrow="Standing" />
        <Loading label="Loading your standing" />
      </Shell>
    )
  }
  if (me.isError || !caddie) {
    return (
      <Shell>
        <CaddieTabHeader eyebrow="Standing" />
        <LoadError message="Couldn’t load your standing." onRetry={() => void me.refetch()} />
      </Shell>
    )
  }

  const header = (
    <View>
      <CaddieTabHeader eyebrow="Standing" />
      <Text style={styles.title} accessibilityRole="header">
        Reviews and standing
      </Text>
      <View style={styles.rule} />
      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.label}>MEMBER RATING</Text>
          <Text style={styles.bigNumber}>{formatRating(caddie.ratingAvg, caddie.ratingCount)}</Text>
          <Text style={styles.caption}>{reviewCountLabel(caddie.ratingCount)}</Text>
        </View>
        <View style={styles.divider} />
        <View style={[styles.stat, styles.statRight]}>
          <Text style={styles.label}>LOOPS COMPLETED</Text>
          {loops.isPending ? (
            <ActivityIndicator color={colors.brand} style={styles.statSpinner} />
          ) : loops.isError ? (
            <Text style={styles.caption}>Couldn’t load</Text>
          ) : (
            <>
              <Text style={styles.bigNumber}>{loops.data}</Text>
              <Text style={styles.caption}>Across your clubs</Text>
            </>
          )}
        </View>
      </View>
      <View style={styles.rule} />
      <Text style={styles.sectionTitle} accessibilityRole="header">
        From members
      </Text>
      <View style={[styles.goldRule, styles.inset]} />
    </View>
  )

  return (
    <Shell>
      <FlatList
        testID="reviews-list"
        data={items}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => <ReviewRow review={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          reviews.isPending ? (
            <Loading label="Loading reviews" />
          ) : reviews.isError ? (
            <LoadError message="Couldn’t load reviews." onRetry={() => void reviews.refetch()} />
          ) : (
            <Text style={[styles.empty, styles.inset]}>
              No reviews yet. Members can review you after a completed round.
            </Text>
          )
        }
        ListFooterComponent={
          reviews.isFetchingNextPage ? (
            <Loading label="Loading more reviews" />
          ) : reviews.isFetchNextPageError ? (
            <LoadError
              message="Couldn’t load more reviews."
              onRetry={() => void reviews.fetchNextPage()}
            />
          ) : reviews.hasNextPage ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Show more reviews"
              onPress={() => void reviews.fetchNextPage()}
              style={({ pressed }) => [styles.more, pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.moreText}>Show more reviews</Text>
            </Pressable>
          ) : undefined
        }
        onEndReached={() => {
          if (reviews.hasNextPage && !reviews.isFetchingNextPage && !reviews.isError) {
            void reviews.fetchNextPage()
          }
        }}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        contentContainerStyle={styles.list}
      />
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {children}
    </SafeAreaView>
  )
}

function ReviewRow({ review }: { review: CaddieReview }) {
  return (
    <View style={[styles.review, styles.inset]}>
      <View style={styles.reviewMeta}>
        <Text style={styles.stars} accessibilityLabel={`${review.rating} out of 5 stars`}>
          {stars(review.rating)}
        </Text>
        <Text style={styles.caption}>{formatReviewMonth(review.createdAt)}</Text>
      </View>
      {review.comment ? <Text style={styles.quote}>“{review.comment}”</Text> : null}
      <Text style={styles.reviewer}>— {review.reviewer.name}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { paddingBottom: spacing.xl },
  inset: { marginHorizontal: spacing.lg },
  title: {
    ...type.heading,
    color: colors.foreground,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  rule: { height: 1, backgroundColor: colors.border },
  goldRule: { height: 1, backgroundColor: colors.gold },
  stats: { flexDirection: 'row', paddingVertical: spacing.lg },
  stat: { flex: 1, paddingLeft: spacing.lg, paddingRight: spacing.md, gap: spacing.sm },
  statRight: { paddingLeft: spacing.md },
  divider: { width: 1, backgroundColor: colors.border },
  statSpinner: { alignSelf: 'flex-start', marginTop: spacing.lg },
  label: { ...type.label, color: colors.mutedForeground },
  bigNumber: { fontFamily: fonts.serif, fontSize: 72, lineHeight: 84, color: colors.foreground },
  caption: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 20, color: colors.mutedForeground },
  sectionTitle: {
    ...type.subheading,
    fontSize: 34,
    lineHeight: 41,
    color: colors.foreground,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  empty: { ...type.body, color: colors.mutedForeground, paddingVertical: spacing.lg },
  review: {
    paddingVertical: spacing.lg,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  reviewMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stars: { fontSize: 17, letterSpacing: 1, color: colors.gold },
  quote: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 29, color: colors.foreground },
  more: { alignItems: 'center', padding: spacing.lg },
  moreText: { ...type.body, fontFamily: fonts.sansMedium, color: colors.brand },
  reviewer: { ...type.label, color: colors.mutedForeground },
})
