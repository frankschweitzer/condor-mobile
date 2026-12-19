// Caddie Profile tab (MOB-6, Figma 15:365): name, photo placeholder, bio and
// years of experience, editable with PATCH /caddies/me, then the MOB-7
// account block (role switcher, sign out). Hidden for the MVP: the
// "Verification pending" banner (VER-1) and photo upload (BE-24).

import { useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import {
  type Caddie,
  draftFrom,
  MAX_BIO,
  MAX_YEARS,
  useUpdateCaddieProfile,
  validateDraft,
} from '@/lib/caddie-profile'
import { useMe, profileErrorMessage } from '@/lib/me'
import { colors, fonts, radius, spacing, type } from '@/theme'
import { AccountSection } from './account-section'
import { CaddieTabHeader, LoadError, Loading } from './caddie-screen'

export function CaddieProfile() {
  const me = useMe()
  const caddie = me.data?.caddie ?? null
  const [editing, setEditing] = useState(false)

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <CaddieTabHeader eyebrow="Profile" />
          {me.isPending ? (
            <Loading label="Loading your profile" />
          ) : me.isError || !caddie ? (
            <LoadError message="Couldn’t load your profile." onRetry={() => void me.refetch()} />
          ) : editing ? (
            <EditForm caddie={caddie} onDone={() => setEditing(false)} />
          ) : (
            <Details caddie={caddie} onEdit={() => setEditing(true)} />
          )}
          <View style={styles.inset}>
            <AccountSection role="caddie" />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')
}

function Details({ caddie, onEdit }: { caddie: Caddie; onEdit: () => void }) {
  const years = caddie.yearsExperience ?? 0
  return (
    <View style={styles.section}>
      <Text style={styles.name} accessibilityRole="header">
        {caddie.name}
      </Text>
      <View style={styles.photo} accessibilityLabel="Profile photo placeholder">
        <Text style={styles.initials}>{initials(caddie.name)}</Text>
      </View>
      <View style={styles.rule} />

      <View style={styles.block}>
        <Text style={styles.label}>ABOUT</Text>
        <Text style={caddie.bio ? styles.body : styles.muted}>
          {caddie.bio || 'Add a short bio so members know who’s on their bag.'}
        </Text>
      </View>

      <View style={styles.block}>
        <Text style={styles.label}>YEARS OF EXPERIENCE</Text>
        <Text style={styles.body}>
          {years} {years === 1 ? 'year' : 'years'}
        </Text>
      </View>

      <Button label="Edit profile" onPress={onEdit} />
    </View>
  )
}

function EditForm({ caddie, onDone }: { caddie: Caddie; onDone: () => void }) {
  const [draft, setDraft] = useState(() => draftFrom(caddie))
  const [message, setMessage] = useState<string | null>(null)
  const update = useUpdateCaddieProfile()

  function save() {
    const result = validateDraft(draft)
    if (!result.ok) {
      setMessage(result.message)
      return
    }
    setMessage(null)
    update.mutate(result.patch, {
      onSuccess: onDone,
      onError: (err) => setMessage(profileErrorMessage(err)),
    })
  }

  return (
    <View style={styles.section}>
      <Text style={styles.name} accessibilityRole="header">
        Edit profile
      </Text>
      <FormField
        label="Name"
        value={draft.name}
        onChangeText={(name) => setDraft((d) => ({ ...d, name }))}
        autoComplete="name"
        textContentType="name"
      />
      <FormField
        label="Bio"
        value={draft.bio}
        onChangeText={(bio) => setDraft((d) => ({ ...d, bio }))}
        multiline
        maxLength={MAX_BIO}
        style={styles.bioInput}
      />
      <FormField
        label="Years of experience"
        value={draft.years}
        onChangeText={(years) => setDraft((d) => ({ ...d, years: years.replace(/\D/g, '') }))}
        keyboardType="number-pad"
        maxLength={String(MAX_YEARS).length}
      />
      {message ? (
        <Text style={styles.error} accessibilityRole="alert">
          {message}
        </Text>
      ) : null}
      <Button label="Save" onPress={save} busy={update.isPending} />
      <Button label="Cancel" onPress={onDone} tone="plain" disabled={update.isPending} />
    </View>
  )
}

function FormField({ label, style, ...input }: TextInputProps & { label: string }) {
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <TextInput
        accessibilityLabel={label}
        selectionColor={colors.brand}
        placeholderTextColor={colors.mutedForeground}
        style={[styles.input, style]}
        {...input}
      />
    </View>
  )
}

type ButtonProps = {
  label: string
  onPress: () => void
  tone?: 'brand' | 'plain'
  busy?: boolean
  disabled?: boolean
}

function Button({ label, onPress, tone = 'brand', busy, disabled }: ButtonProps) {
  const brand = tone === 'brand'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        brand ? styles.buttonBrand : styles.buttonPlain,
        (pressed || disabled) && { opacity: 0.6 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={colors.brandForeground} />
      ) : (
        <Text style={[styles.buttonText, { color: brand ? colors.brandForeground : colors.brand }]}>
          {label}
        </Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: spacing.xl, gap: spacing.lg },
  inset: { paddingHorizontal: spacing.lg },
  section: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg },
  name: { fontFamily: fonts.serif, fontSize: 42, lineHeight: 50, color: colors.foreground },
  photo: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: colors.muted,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontFamily: fonts.serif, fontSize: 96, color: colors.mutedForeground },
  rule: { height: 1, backgroundColor: colors.border },
  block: { gap: spacing.sm },
  label: { ...type.label, color: colors.mutedForeground },
  body: { fontFamily: fonts.sans, fontSize: 18, lineHeight: 28, color: colors.foreground },
  muted: { fontFamily: fonts.sans, fontSize: 18, lineHeight: 28, color: colors.mutedForeground },
  input: {
    ...type.body,
    color: colors.foreground,
    backgroundColor: colors.card,
    borderColor: colors.input,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  bioInput: { minHeight: 120, textAlignVertical: 'top' },
  error: { ...type.body, color: colors.destructive },
  button: {
    borderRadius: radius.button,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  buttonBrand: { backgroundColor: colors.brand },
  buttonPlain: { borderWidth: 1, borderColor: colors.border },
  buttonText: { fontFamily: fonts.sansMedium, fontSize: 16 },
})
