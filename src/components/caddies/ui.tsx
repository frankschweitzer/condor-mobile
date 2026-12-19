// Small building blocks for the member Caddies tab (Figma 16:2).

import FontAwesome from '@expo/vector-icons/FontAwesome'
import { Image } from 'expo-image'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'

import { colors, fonts, radius, spacing } from '@/theme'

const logo = require('../../../assets/images/condor-logo.png')

/** Logo, "Condor" and the golfer's name, over a hairline. */
export function AppHeader({ name }: { name?: string | null }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <View style={styles.brand}>
          <Image source={logo} style={styles.logo} accessibilityLabel="Condor logo" />
          <Text style={styles.wordmark}>Condor</Text>
        </View>
        {name ? (
          <Text style={styles.name} numberOfLines={1}>
            {name.toUpperCase()}
          </Text>
        ) : null}
      </View>
      <View style={styles.hairline} />
    </View>
  )
}

/** Small caps text, like "HANDICAP" or "BOOK UP TO AN HOUR BEFORE…". */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <Text style={styles.eyebrow}>{children}</Text>
}

type ButtonProps = {
  label: string
  onPress: () => void
  tone?: 'solid' | 'outline'
  busy?: boolean
  disabled?: boolean
  accessibilityLabel?: string
}

/** Rounded button: solid green (main action) or outlined. */
export function Button({
  label,
  onPress,
  tone = 'solid',
  busy,
  disabled,
  accessibilityLabel,
}: ButtonProps) {
  const solid = tone === 'solid'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        solid ? styles.buttonSolid : styles.buttonOutline,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={solid ? colors.brandForeground : colors.brand} />
      ) : (
        <Text style={[styles.buttonText, { color: solid ? colors.brandForeground : colors.brand }]}>
          {label}
        </Text>
      )}
    </Pressable>
  )
}

type ChipProps = {
  label: string
  /** Small caps line above the label (day strip). */
  eyebrow?: string
  selected: boolean
  onPress: () => void
  accessibilityLabel?: string
}

/** A selectable tile: the day strip, tee times and the club picker. */
export function Chip({ label, eyebrow, selected, onPress, accessibilityLabel }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (eyebrow ? `${eyebrow} ${label}` : label)}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        eyebrow ? styles.chipTall : null,
        selected && styles.chipSelected,
        pressed && styles.pressed,
      ]}
    >
      {eyebrow ? (
        <Text style={[styles.chipEyebrow, selected && styles.onBrand]}>{eyebrow}</Text>
      ) : null}
      <Text
        style={[eyebrow ? styles.chipValue : styles.chipLabel, selected && styles.onBrand]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  )
}

type HeartProps = {
  favorite: boolean
  onPress: () => void
  disabled?: boolean
  name: string
}

/** The round favorite button on a caddie photo. */
export function HeartButton({ favorite, onPress, disabled, name }: HeartProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={favorite ? `Remove ${name} from favorites` : `Add ${name} to favorites`}
      accessibilityState={{ selected: favorite, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.heart, pressed && styles.pressed]}
    >
      <FontAwesome
        name={favorite ? 'heart' : 'heart-o'}
        size={18}
        color={favorite ? colors.destructive : colors.brand}
      />
    </Pressable>
  )
}

/** Centered loading spinner. */
export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <View style={styles.state} accessibilityLabel={label}>
      <ActivityIndicator color={colors.brand} />
    </View>
  )
}

type MessageProps = {
  title: string
  body?: string
  action?: { label: string; onPress: () => void }
  tone?: 'empty' | 'error'
}

/** Empty and error states. */
export function Message({ title, body, action, tone = 'empty' }: MessageProps) {
  return (
    <View style={styles.state} accessibilityRole={tone === 'error' ? 'alert' : undefined}>
      <Text style={[styles.stateTitle, tone === 'error' && styles.errorText]}>{title}</Text>
      {body ? <Text style={styles.stateBody}>{body}</Text> : null}
      {action ? <Button label={action.label} onPress={action.onPress} tone="outline" /> : null}
    </View>
  )
}

/** "Load more" for paged lists. */
export function LoadMore({
  visible,
  busy,
  onPress,
}: {
  visible: boolean
  busy: boolean
  onPress: () => void
}) {
  if (!visible) return null
  return (
    <View style={styles.loadMore}>
      <Button label="Load more" onPress={onPress} tone="outline" busy={busy} />
    </View>
  )
}

export const caddieStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card + 4,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    gap: spacing.md,
  },
})

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 36, height: 36, borderRadius: 8 },
  wordmark: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: colors.foreground },
  name: {
    fontFamily: fonts.sans,
    fontSize: 13,
    letterSpacing: 2.3,
    color: colors.foreground,
    flexShrink: 1,
    marginLeft: spacing.md,
  },
  hairline: { height: 1, backgroundColor: colors.border },
  eyebrow: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 20,
    letterSpacing: 2.3,
    color: colors.mutedForeground,
  },
  button: {
    flex: 1,
    minHeight: 54,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  buttonSolid: { backgroundColor: colors.brand, borderColor: colors.brand },
  buttonOutline: { backgroundColor: 'transparent', borderColor: colors.border },
  buttonText: { fontFamily: fonts.sansMedium, fontSize: 17 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  chip: {
    minWidth: 78,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTall: { minHeight: 65, paddingVertical: 8 },
  chipSelected: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipEyebrow: {
    fontFamily: fonts.sans,
    fontSize: 12,
    letterSpacing: 1.8,
    color: colors.mutedForeground,
  },
  chipValue: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 31, color: colors.foreground },
  chipLabel: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.foreground },
  onBrand: { color: colors.brandForeground },
  heart: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  state: { padding: spacing.xl, alignItems: 'stretch', gap: spacing.md },
  stateTitle: {
    fontFamily: fonts.serif,
    fontSize: 26,
    lineHeight: 32,
    color: colors.foreground,
    textAlign: 'center',
  },
  stateBody: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  errorText: { color: colors.destructive },
  loadMore: { flexDirection: 'row', paddingVertical: spacing.md },
})
