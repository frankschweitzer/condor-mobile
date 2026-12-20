// Caddie card from Figma 16:26: photo with name and club, a stat strip,
// details, then "View full profile" and "Book".
//
// Age, handicap and "trained at" (MOB-9) show only when set; the API never
// sends golfers a caddie's birth date. Hidden for the MVP: "Available now"
// (on duty, API-CAD-1) and hometown.

import { Image } from 'expo-image'
import { StyleSheet, Text, View } from 'react-native'

import {
  type AvailableCaddie,
  experienceText,
  formatRate,
  formatRating,
} from '@/lib/member-caddies'
import { handicapText } from '@/lib/handicap'
import { colors, fonts, radius, spacing } from '@/theme'
import { Button, caddieStyles, HeartButton } from './ui'

type Props = {
  caddie: AvailableCaddie
  clubName: string
  onViewProfile: () => void
  onBook: () => void
  onToggleFavorite: () => void
}

export function CaddieCard({ caddie, clubName, onViewProfile, onBook, onToggleFavorite }: Props) {
  const rate = formatRate(caddie.suggestedRateCents)
  return (
    <View style={caddieStyles.card} testID={`caddie-card-${caddie.id}`}>
      <CaddiePhoto
        name={caddie.name}
        photoUrl={caddie.photoUrl}
        subtitle={clubName}
        badges={[
          caddie.level ? `Level ${caddie.level}` : null,
          caddie.loopedWithYou ? 'Looped with you' : null,
        ]}
        favorite={caddie.favorite}
        onToggleFavorite={onToggleFavorite}
      />
      <StatStrip
        stats={[
          { label: 'RATING', value: formatRating(caddie.ratingAvg, caddie.ratingCount) },
          { label: 'ROUNDS', value: String(caddie.loopsAtClub) },
          { label: 'RATE', value: rate ?? '—' },
        ]}
      />
      <View style={styles.details}>
        <DetailRow label="EXPERIENCE" value={experienceText(caddie.yearsExperience)} />
        <PersonalRows caddie={caddie} />
        <DetailRow
          label="REVIEWS"
          value={
            caddie.ratingCount === 0
              ? 'No reviews yet'
              : `${caddie.ratingCount} ${caddie.ratingCount === 1 ? 'review' : 'reviews'}`
          }
        />
      </View>
      <View style={styles.actions}>
        <Button
          label="View full profile"
          tone="outline"
          onPress={onViewProfile}
          accessibilityLabel={`View ${caddie.name}'s full profile`}
        />
        <Button
          label={rate ? `Book · ${rate}` : 'Book'}
          onPress={onBook}
          accessibilityLabel={`Book ${caddie.name}`}
        />
      </View>
    </View>
  )
}

type PhotoProps = {
  name: string
  photoUrl: string | null
  subtitle?: string
  badges?: (string | null)[]
  favorite?: boolean
  onToggleFavorite?: () => void
  favoriteDisabled?: boolean
}

/** Square photo (or initials on green) with the name over a dark fade. */
export function CaddiePhoto({
  name,
  photoUrl,
  subtitle,
  badges = [],
  favorite,
  onToggleFavorite,
  favoriteDisabled,
}: PhotoProps) {
  const shown = badges.filter((b): b is string => !!b)
  return (
    <View style={styles.photo}>
      {photoUrl ? (
        <Image
          source={{ uri: photoUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityLabel={`Photo of ${name}`}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.initialsWrap]}>
          <Text style={styles.initials}>{initials(name)}</Text>
        </View>
      )}
      <View style={styles.fade} />
      {onToggleFavorite && favorite !== undefined ? (
        <View style={styles.heartSlot}>
          <HeartButton
            favorite={favorite}
            onPress={onToggleFavorite}
            disabled={favoriteDisabled}
            name={name}
          />
        </View>
      ) : null}
      <View style={styles.photoText}>
        {shown.length ? (
          <View style={styles.badges}>
            {shown.map((b) => (
              <View key={b} style={styles.badge}>
                <View style={styles.badgeDot} />
                <Text style={styles.badgeText}>{b}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={styles.name} accessibilityRole="header">
          {name}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  )
}

export function StatStrip({ stats }: { stats: { label: string; value: string }[] }) {
  return (
    <View style={styles.stats}>
      {stats.map((s, i) => (
        <View key={s.label} style={[styles.stat, i > 0 && styles.statDivider]}>
          <Text style={styles.statLabel}>{s.label}</Text>
          <Text style={styles.statValue}>{s.value}</Text>
        </View>
      ))}
    </View>
  )
}

/** Age, handicap and trained at, each only when the API sends a value. */
export function PersonalRows({
  caddie,
}: {
  caddie: { age?: number | null; handicap?: number | null; trainedAt?: string | null }
}) {
  return (
    <>
      {caddie.age !== null && caddie.age !== undefined ? (
        <DetailRow label="AGE" value={String(caddie.age)} />
      ) : null}
      {caddie.handicap !== null && caddie.handicap !== undefined ? (
        <DetailRow label="HANDICAP" value={handicapText(caddie.handicap)} />
      ) : null}
      {caddie.trainedAt ? <DetailRow label="TRAINED AT" value={caddie.trainedAt} /> : null}
    </>
  )
}

export function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  )
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')
}

const styles = StyleSheet.create({
  photo: {
    aspectRatio: 326 / 330,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.brand2,
    justifyContent: 'flex-end',
  },
  initialsWrap: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand2 },
  initials: { fontFamily: fonts.serif, fontSize: 96, color: 'rgba(250, 242, 230, 0.35)' },
  fade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: '45%',
    backgroundColor: 'rgba(20, 35, 24, 0.35)',
  },
  heartSlot: { position: 'absolute', top: 12, right: 12 },
  photoText: { padding: 20, gap: 6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  badgeDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.gold },
  badgeText: { fontFamily: fonts.sans, fontSize: 14, color: colors.foreground },
  name: { fontFamily: fonts.serif, fontSize: 44, lineHeight: 46, color: colors.brandForeground },
  subtitle: { fontFamily: fonts.sans, fontSize: 16, color: colors.brandForeground },
  stats: {
    flexDirection: 'row',
    backgroundColor: colors.muted,
    borderRadius: radius.button,
    paddingVertical: 12,
  },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: colors.border },
  statLabel: {
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.6,
    color: colors.mutedForeground,
  },
  statValue: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 31, color: colors.foreground },
  details: { paddingHorizontal: spacing.sm, gap: 12 },
  detail: { flexDirection: 'row', gap: 12 },
  detailLabel: {
    width: 92,
    paddingTop: 3,
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.6,
    color: colors.mutedForeground,
  },
  detailValue: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 21,
    color: colors.foreground,
  },
  actions: { flexDirection: 'row', gap: 10, padding: spacing.sm, paddingTop: 0 },
})
