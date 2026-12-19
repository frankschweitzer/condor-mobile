// Shared pieces of the caddie Standing and Profile tabs (Figma 15:295, 15:365).

import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native'

import { colors, fonts, spacing, type } from '@/theme'

const logo = require('../../assets/images/condor-logo.png')

/** Logo, "Condor", the tab's name on the right, and a rule under them. */
export function CaddieTabHeader({ eyebrow }: { eyebrow: string }) {
  return (
    <View style={styles.header}>
      <View style={styles.brandRow}>
        <View style={styles.brand}>
          <Image source={logo} style={styles.logo} accessibilityIgnoresInvertColors />
          <Text style={styles.wordmark}>Condor</Text>
        </View>
        <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>
      </View>
      <View style={styles.rule} />
    </View>
  )
}

export function Loading({ label }: { label: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.brand} accessibilityLabel={label} />
    </View>
  )
}

/** A failed load, with a way to try again. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Try again"
        onPress={onRetry}
        style={({ pressed }) => [styles.retry, pressed && { opacity: 0.6 }]}
      >
        <Text style={styles.retryText}>Try again</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xl,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 36, height: 36, borderRadius: 8 },
  wordmark: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: colors.foreground },
  eyebrow: {
    ...type.label,
    fontFamily: fonts.sans,
    fontSize: 13,
    letterSpacing: 2.6,
    color: colors.mutedForeground,
  },
  rule: { height: 1, backgroundColor: colors.border },
  center: { padding: spacing.xl, alignItems: 'center', gap: spacing.md },
  errorText: { ...type.body, color: colors.destructive, textAlign: 'center' },
  retry: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  retryText: { ...type.body, fontFamily: fonts.sansMedium, color: colors.brand },
})
