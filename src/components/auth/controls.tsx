// Form controls for the green sign-in screens (Figma 15:16 / 15:39).

import type { ComponentRef, Ref } from 'react'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native'

import { colors, fonts } from '@/theme'

export type TextInputRef = ComponentRef<typeof TextInput>

type FieldProps = Omit<TextInputProps, 'style' | 'ref'> & {
  label: string
  ref?: Ref<TextInputRef>
}

/** Small caps label, text input and a cream underline. */
export function Field({ label, ref, ...input }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor="rgba(250, 242, 230, 0.45)"
        selectionColor={colors.gold}
        style={styles.input}
        {...input}
      />
      <View style={styles.underline} />
    </View>
  )
}

type ButtonProps = {
  label: string
  onPress: () => void
  /** Gold is the main action; light is the second choice (Choose role). */
  tone?: 'gold' | 'light'
  busy?: boolean
  disabled?: boolean
}

/** Outlined, rounded button. */
export function OutlineButton({ label, onPress, tone = 'gold', busy, disabled }: ButtonProps) {
  const tint = tone === 'gold' ? colors.gold : colors.background
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor: tint },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={tint} />
      ) : (
        <Text style={[styles.buttonText, { color: tint }]}>{label}</Text>
      )}
    </Pressable>
  )
}

type LinkProps = { label: string; onPress: () => void; align?: 'left' | 'center' }

/** Plain text action, like "Back" under the caddie Sign in button. */
export function TextAction({ label, onPress, align = 'left' }: LinkProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <Text style={[styles.link, { textAlign: align }]}>{label}</Text>
    </Pressable>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {message}
    </Text>
  )
}

const styles = StyleSheet.create({
  field: { gap: 10, paddingTop: 6 },
  label: { fontFamily: fonts.sans, fontSize: 12, letterSpacing: 2.16, color: colors.background },
  input: {
    fontFamily: fonts.sans,
    fontSize: 18,
    color: colors.background,
    paddingVertical: 0,
    minHeight: 24,
  },
  underline: { height: 1, backgroundColor: colors.background },
  button: {
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 22,
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontFamily: fonts.sans, fontSize: 18 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  link: { fontFamily: fonts.sans, fontSize: 16, color: colors.background },
  error: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.destructiveOnBrand },
})
