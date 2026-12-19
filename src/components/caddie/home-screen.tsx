// Caddie Home (Figma 15:55). The Figma hero is the on/off duty toggle with
// radius and "clubs in range" (API-CAD-1); for the MVP it shows the next loop
// and pending requests instead, and the stats show approved clubs.

import { Image } from 'expo-image'
import { router } from 'expo-router'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useMe } from '@/lib/me'
import {
  apiErrorMessage,
  formatRate,
  nextLoop,
  useMyAffiliations,
  useMyBookings,
} from '@/lib/caddie/queries'
import { clockTime, shortDate, zonedDate, zonedMinutes } from '@/lib/caddie/zoned'
import { colors, fonts, spacing, type } from '@/theme'
import { ClubRow } from './club-row'
import { Button, SectionLabel, StateView, screenStyles } from './ui'

const logo = require('../../../assets/images/condor-logo.png')

export function greeting(now = new Date()) {
  const h = now.getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function CaddieHomeScreen() {
  const me = useMe()
  const affiliations = useMyAffiliations()
  const requested = useMyBookings('requested')
  const confirmed = useMyBookings('confirmed')

  const firstName = me.data?.caddie?.name.trim().split(/\s+/)[0] ?? ''
  const clubs = (affiliations.data ?? []).filter((a) => a.status !== 'removed')
  const approved = clubs.filter((a) => a.status === 'approved')
  const next = confirmed.data ? nextLoop(confirmed.data.items) : null
  const pending = requested.data?.items.filter(
    (b) => !b.expiresAt || new Date(b.expiresAt) > new Date(),
  )
  const rates = approved.map((a) => a.suggestedRateCents).filter((c): c is number => c != null)
  const rate = rates.length ? formatRate(Math.min(...rates)) : null

  const refreshing = affiliations.isRefetching || requested.isRefetching || confirmed.isRefetching
  const refresh = () => {
    void affiliations.refetch()
    void requested.refetch()
    void confirmed.refetch()
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} />
        }
      >
        <View style={styles.hero}>
          <View style={styles.topBar}>
            <View style={styles.brandRow}>
              <Image source={logo} style={styles.logo} accessibilityLabel="Condor" />
              <Text style={styles.wordmark}>Condor</Text>
            </View>
            {firstName ? <Text style={styles.name}>{firstName.toUpperCase()}</Text> : null}
          </View>
          <View style={styles.goldRule} />

          <View style={styles.heroBody}>
            <View style={styles.eyebrowRow}>
              <View style={styles.dot} />
              <Text style={styles.eyebrow}>{greeting().toUpperCase()}</Text>
            </View>
            <NextLoop
              loading={confirmed.isPending}
              error={confirmed.isError}
              next={next}
              onRetry={() => void confirmed.refetch()}
            />
            <Button
              label="Set your availability"
              variant="light"
              onPress={() => router.push('/caddie/availability')}
            />
          </View>

          <View style={styles.cream} />
          <View style={styles.stats}>
            <Stat
              label="PENDING"
              value={
                requested.isPending
                  ? '–'
                  : requested.isError
                    ? '!'
                    : `${pending?.length ?? 0}${requested.data?.more ? '+' : ''}`
              }
              caption={pending?.length === 1 ? 'request' : 'requests'}
              onPress={() => router.push('/caddie/bookings')}
            />
            <View style={styles.statRule} />
            <Stat label="YOUR RATE" value={rate ?? '—'} caption="/ round · shown to members" />
            <View style={styles.statRule} />
            <Stat
              label="CLUBS"
              value={affiliations.isPending ? '–' : String(approved.length)}
              caption="approved"
            />
          </View>
        </View>

        <View style={screenStyles.content}>
          <View style={styles.sectionHeader}>
            <SectionLabel>Your clubs</SectionLabel>
          </View>
          {affiliations.isPending || affiliations.isError || clubs.length === 0 ? (
            <StateView
              loading={affiliations.isPending}
              error={
                affiliations.isError
                  ? apiErrorMessage(affiliations.error, 'Couldn’t load your clubs.')
                  : null
              }
              onRetry={() => void affiliations.refetch()}
              empty="You’re not on a club’s roster yet. Apply to the clubs you caddie at."
            />
          ) : (
            clubs.map((a) => <ClubRow key={a.id} affiliation={a} />)
          )}
          <Button
            label="Apply to a club"
            variant="outline"
            onPress={() => router.push('/caddie/apply')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

function NextLoop({
  loading,
  error,
  next,
  onRetry,
}: {
  loading: boolean
  error: boolean
  next: ReturnType<typeof nextLoop>
  onRetry: () => void
}) {
  if (loading) {
    return <Text style={styles.heroText}>Loading your loops…</Text>
  }
  if (error) {
    return (
      <Text style={styles.heroText} onPress={onRetry} accessibilityRole="button">
        Couldn’t load your loops. Tap to try again.
      </Text>
    )
  }
  if (!next) {
    return (
      <>
        <Text style={styles.heroTitle} accessibilityRole="header">
          No loops booked
        </Text>
        <Text style={styles.heroText}>
          Set the times you can caddie. Members at your clubs can book you then, and we’ll alert you
          the moment they do.
        </Text>
      </>
    )
  }
  const tee = new Date(next.teeTime)
  const tz = next.club.timezone
  return (
    <>
      <Text style={styles.heroLabel}>NEXT LOOP</Text>
      <Text style={styles.heroTitle} accessibilityRole="header">
        {shortDate(zonedDate(tee, tz))}
        {'\n'}
        {clockTime(zonedMinutes(tee, tz))}
      </Text>
      <Text style={styles.heroText}>
        {next.club.name} · {next.golfer.name} · {next.players}{' '}
        {next.players === 1 ? 'player' : 'players'}
      </Text>
    </>
  )
}

function Stat({
  label,
  value,
  caption,
  onPress,
}: {
  label: string
  value: string
  caption: string
  onPress?: () => void
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text
        style={styles.statValue}
        onPress={onPress}
        accessibilityRole={onPress ? 'button' : 'text'}
        accessibilityLabel={`${label.toLowerCase()}: ${value} ${caption}`}
      >
        {value}
      </Text>
      <Text style={styles.statCaption}>{caption}</Text>
    </View>
  )
}

const onBrand = colors.brandForeground

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.brand },
  scroll: { backgroundColor: colors.background },
  hero: {
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 36, height: 36, borderRadius: 8 },
  wordmark: { fontFamily: fonts.serif, fontSize: 30, color: onBrand },
  name: { fontFamily: fonts.sans, fontSize: 13, letterSpacing: 2.3, color: onBrand },
  goldRule: { height: 1, backgroundColor: colors.gold, marginTop: spacing.lg },
  heroBody: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  eyebrow: { fontFamily: fonts.sans, fontSize: 13, letterSpacing: 2.3, color: colors.gold },
  heroLabel: { ...type.label, color: onBrand, opacity: 0.8 },
  heroTitle: {
    fontFamily: fonts.serif,
    fontSize: 44,
    lineHeight: 50,
    color: onBrand,
    textAlign: 'center',
  },
  heroText: { ...type.body, color: onBrand, textAlign: 'center' },
  cream: { height: 1, backgroundColor: onBrand, opacity: 0.8 },
  stats: { flexDirection: 'row', paddingTop: spacing.lg },
  stat: { flex: 1, alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  statRule: { width: 1, backgroundColor: onBrand, opacity: 0.6 },
  statLabel: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 1.8, color: onBrand },
  statValue: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 42, color: onBrand },
  statCaption: { fontFamily: fonts.sans, fontSize: 13, color: onBrand, textAlign: 'center' },
  sectionHeader: { paddingTop: spacing.sm },
})
