// Small building blocks for the caddie Bookings screens (Figma 15:224).
import { Image } from 'expo-image'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'

import { colors, fonts, radius, spacing, type } from '@/theme'

const logo = require('../../../assets/images/condor-logo.png')

/** Logo, wordmark and the section label on the right, over a rule. */
export function BookingsHeader() {
  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        <Image source={logo} style={styles.logo} accessibilityLabel="Condor" />
        <Text style={styles.wordmark}>Condor</Text>
      </View>
      <Text style={styles.section}>BOOKINGS</Text>
    </View>
  )
}

type ButtonProps = {
  label: string
  onPress: () => void
  variant?: 'primary' | 'outline'
  disabled?: boolean
  busy?: boolean
}

export function ActionButton({ label, onPress, variant = 'primary', disabled, busy }: ButtonProps) {
  const primary = variant === 'primary'
  const inactive = disabled || busy
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonOutline,
        inactive && styles.buttonDisabled,
        pressed && styles.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={primary ? colors.brandForeground : colors.brand} />
      ) : (
        <Text style={[styles.buttonText, primary && styles.buttonTextPrimary]}>{label}</Text>
      )}
    </Pressable>
  )
}

/** An underlined text action, like the Figma card links. */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  )
}

export function Centered({ children }: { children: ReactNode }) {
  return <View style={styles.centered}>{children}</View>
}

export function LoadingState() {
  return (
    <Centered>
      <ActivityIndicator color={colors.brand} accessibilityLabel="Loading" />
    </Centered>
  )
}

export function MessageState({
  title,
  text,
  action,
}: {
  title: string
  text?: string
  action?: { label: string; onPress: () => void }
}) {
  return (
    <Centered>
      <Text style={styles.stateTitle}>{title}</Text>
      {text ? <Text style={styles.stateText}>{text}</Text> : null}
      {action ? (
        <ActionButton label={action.label} onPress={action.onPress} variant="outline" />
      ) : null}
    </Centered>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <Text style={styles.error} accessibilityRole="alert">
      {children}
    </Text>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xl,
    marginHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md - 4 },
  logo: { width: 36, height: 36, borderRadius: 6 },
  wordmark: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: colors.foreground },
  section: {
    ...type.label,
    fontFamily: fonts.sans,
    fontSize: 13,
    letterSpacing: 2.6,
    color: colors.mutedForeground,
  },
  button: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: 48,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  buttonPrimary: { backgroundColor: colors.brand },
  buttonOutline: { borderWidth: 1, borderColor: colors.brand },
  buttonDisabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  buttonText: { ...type.body, fontFamily: fonts.sansMedium, color: colors.brand },
  buttonTextPrimary: { color: colors.brandForeground },
  link: { ...type.body, color: colors.foreground, textDecorationLine: 'underline' },
  centered: { padding: spacing.xl, alignItems: 'center', gap: spacing.md },
  stateTitle: {
    fontFamily: fonts.serif,
    fontSize: 24,
    lineHeight: 30,
    color: colors.foreground,
    textAlign: 'center',
  },
  stateText: { ...type.body, color: colors.mutedForeground, textAlign: 'center' },
  error: { ...type.body, fontSize: 14, color: colors.destructive },
})
