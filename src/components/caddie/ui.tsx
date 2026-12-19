// Small building blocks for the caddie Home and Availability screens (cream
// Figma frames 15:55 / 15:126).

import Feather from '@expo/vector-icons/Feather'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'

import { colors, fonts, radius, spacing, type } from '@/theme'

type ButtonProps = {
  label: string
  onPress: () => void
  /** solid = green fill; outline = green outline on cream; light = cream outline on green. */
  variant?: 'solid' | 'outline' | 'light'
  busy?: boolean
  disabled?: boolean
  compact?: boolean
}

export function Button({
  label,
  onPress,
  variant = 'solid',
  busy,
  disabled,
  compact,
}: ButtonProps) {
  const solid = variant === 'solid'
  const tint = variant === 'outline' ? colors.brand : colors.brandForeground
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        solid ? styles.buttonSolid : styles.buttonOutline,
        variant === 'light' && styles.buttonLight,
        pressed && styles.pressed,
        (disabled || busy) && styles.disabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={tint} />
      ) : (
        <Text style={[styles.buttonText, compact && styles.buttonTextCompact, { color: tint }]}>
          {label}
        </Text>
      )}
    </Pressable>
  )
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>
}

export function SectionLabel({ children }: { children: string }) {
  return <Text style={styles.sectionLabel}>{children.toUpperCase()}</Text>
}

const STATUS_LABEL = { approved: 'Approved', pending: 'Pending', removed: 'Removed' } as const

export function StatusBadge({ status }: { status: keyof typeof STATUS_LABEL }) {
  return (
    <View style={[styles.badge, status === 'approved' && styles.badgeApproved]}>
      <Text style={[styles.badgeText, status === 'approved' && styles.badgeTextApproved]}>
        {STATUS_LABEL[status]}
      </Text>
    </View>
  )
}

/** Loading spinner, error with Try again, or an empty message. */
export function StateView({
  loading,
  error,
  onRetry,
  empty,
}: {
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  empty?: string
}) {
  if (loading) {
    return (
      <View style={styles.state}>
        <ActivityIndicator color={colors.brand} accessibilityLabel="Loading" />
      </View>
    )
  }
  if (error) {
    return (
      <View style={styles.state}>
        <Text style={styles.errorText} accessibilityRole="alert">
          {error}
        </Text>
        {onRetry ? <Button label="Try again" variant="outline" compact onPress={onRetry} /> : null}
      </View>
    )
  }
  if (empty) {
    return (
      <View style={styles.state}>
        <Text style={styles.muted}>{empty}</Text>
      </View>
    )
  }
  return null
}

export function BackLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Back to ${label}`}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.back, pressed && styles.pressed]}
    >
      <Feather name="arrow-left" size={16} color={colors.mutedForeground} />
      <Text style={styles.backText}>{label}</Text>
    </Pressable>
  )
}

export const screenStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl * 2 },
  title: { fontFamily: fonts.serif, fontSize: 44, lineHeight: 50, color: colors.foreground },
  intro: { ...type.body, color: colors.mutedForeground },
  rule: { height: 1, backgroundColor: colors.border },
})

const styles = StyleSheet.create({
  button: {
    borderRadius: radius.button,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  buttonCompact: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: 999 },
  buttonSolid: { backgroundColor: colors.brand, borderColor: colors.brand },
  buttonOutline: { backgroundColor: 'transparent', borderColor: colors.brand },
  buttonLight: { borderColor: colors.brandForeground, alignSelf: 'stretch' },
  buttonText: { fontFamily: fonts.sans, fontSize: 17 },
  buttonTextCompact: { fontSize: 15 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  sectionLabel: { ...type.label, color: colors.mutedForeground },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: colors.muted,
  },
  badgeApproved: { backgroundColor: colors.brand },
  badgeText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.mutedForeground },
  badgeTextApproved: { color: colors.brandForeground },
  state: { paddingVertical: spacing.lg, alignItems: 'center', gap: spacing.md },
  errorText: { ...type.body, color: colors.destructive, textAlign: 'center' },
  muted: { ...type.body, color: colors.mutedForeground, textAlign: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  backText: { fontFamily: fonts.sans, fontSize: 16, color: colors.mutedForeground },
})
