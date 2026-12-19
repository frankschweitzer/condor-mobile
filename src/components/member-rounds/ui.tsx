// Small pieces of the member screens' look (Figma 16:216): the Condor header,
// underlined text actions, and loading / error / empty states.

import { Image } from 'expo-image'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'

import { colors, fonts, spacing, type } from '@/theme'

const logo = require('../../../assets/images/condor-logo.png')

/** Logo, wordmark and the screen's eyebrow, over a hairline rule. */
export function MemberHeader({ eyebrow, left }: { eyebrow: string; left?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        {left ?? (
          <View style={styles.brand}>
            <Image source={logo} style={styles.logo} accessibilityIgnoresInvertColors />
            <Text style={styles.wordmark}>Condor</Text>
          </View>
        )}
        <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>
      </View>
      <View style={styles.rule} />
    </View>
  )
}

type ActionProps = {
  label: string
  onPress: () => void
  tone?: 'default' | 'destructive' | 'brand'
  busy?: boolean
  disabled?: boolean
}

/** Underlined text action, like "Cancel round" (Figma 16:240). */
export function TextButton({ label, onPress, tone = 'default', busy, disabled }: ActionProps) {
  const color =
    tone === 'destructive'
      ? colors.destructive
      : tone === 'brand'
        ? colors.brand
        : colors.foreground
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.action, (pressed || disabled) && styles.dim]}
    >
      <Text style={[styles.actionText, { color }]}>{label}</Text>
      {busy ? <ActivityIndicator size="small" color={color} /> : null}
    </Pressable>
  )
}

/** Filled brand button for a form's main action. */
export function PrimaryButton({ label, onPress, busy, disabled }: Omit<ActionProps, 'tone'>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, (pressed || disabled) && styles.dim]}
    >
      {busy ? (
        <ActivityIndicator color={colors.brandForeground} />
      ) : (
        <Text style={styles.primaryText}>{label}</Text>
      )}
    </Pressable>
  )
}

export function Loading({ label }: { label: string }) {
  return (
    <View style={styles.state} accessibilityLabel={label}>
      <ActivityIndicator color={colors.brand} />
    </View>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.state}>
      <Text style={styles.stateText} accessibilityRole="alert">
        {message}
      </Text>
      <TextButton label="Try again" onPress={onRetry} tone="brand" />
    </View>
  )
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <View style={styles.state}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.stateText}>{body}</Text> : null}
    </View>
  )
}

export function InlineError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <Text style={styles.inlineError} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {message}
    </Text>
  )
}

export const memberStyles = StyleSheet.create({
  title: { ...type.heading, color: colors.foreground },
  label: { ...type.label, color: colors.mutedForeground },
  divider: { height: 1, backgroundColor: colors.border },
})

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 68,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 36, height: 36, borderRadius: 8 },
  wordmark: { fontFamily: fonts.serif, fontSize: 30, color: colors.foreground },
  eyebrow: {
    ...type.label,
    fontFamily: fonts.sans,
    fontSize: 13,
    letterSpacing: 2.3,
    color: colors.mutedForeground,
  },
  rule: { height: 1, backgroundColor: colors.border, marginTop: spacing.md },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start' },
  actionText: { fontFamily: fonts.sans, fontSize: 16, textDecorationLine: 'underline' },
  dim: { opacity: 0.6 },
  primary: {
    backgroundColor: colors.brand,
    borderRadius: 16,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  primaryText: { fontFamily: fonts.sansMedium, fontSize: 17, color: colors.brandForeground },
  state: { paddingVertical: spacing.xl, paddingHorizontal: spacing.lg, gap: spacing.md },
  stateText: { ...type.body, color: colors.mutedForeground },
  emptyTitle: { ...type.subheading, color: colors.foreground },
  inlineError: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.destructive },
})
