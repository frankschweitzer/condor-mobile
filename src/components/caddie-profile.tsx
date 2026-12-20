// Caddie Profile tab (MOB-6, Figma 15:365): name, photo placeholder, bio,
// years of experience, birth date and handicap (MOB-9), editable with
// PATCH /caddies/me, then the MOB-7 account block (role switcher, sign out).
// "Trained at" is read only: Condor sets it during verification. Hidden for
// the MVP: the "Verification pending" banner (VER-1) and photo upload (BE-24).

import { DateTimePicker } from '@expo/ui/community/datetime-picker'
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
  birthDateFromPicker,
  birthDateToPicker,
  type Caddie,
  draftFrom,
  formatBirthDate,
  MAX_BIO,
  MAX_YEARS,
  maxBirthDate,
  MIN_BIRTH_DATE,
  useUpdateCaddieProfile,
  validateDraft,
} from '@/lib/caddie-profile'
import { handicapText } from '@/lib/handicap'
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

      {caddie.birthDate ? (
        <View style={styles.block}>
          <Text style={styles.label}>BIRTH DATE</Text>
          <Text style={styles.body}>{formatBirthDate(caddie.birthDate)}</Text>
        </View>
      ) : null}

      {caddie.handicap !== null && caddie.handicap !== undefined ? (
        <View style={styles.block}>
          <Text style={styles.label}>HANDICAP</Text>
          <Text style={styles.body}>{handicapText(caddie.handicap)}</Text>
        </View>
      ) : null}

      {caddie.trainedAt ? (
        <View style={styles.block}>
          <Text style={styles.label}>TRAINED AT</Text>
          <Text style={styles.body}>{caddie.trainedAt}</Text>
          <Text style={styles.hint}>Set by Condor during verification.</Text>
        </View>
      ) : null}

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
      <BirthDateField
        value={draft.birthDate}
        onChange={(birthDate) => setDraft((d) => ({ ...d, birthDate }))}
      />
      <FormField
        label="Handicap"
        value={draft.handicap}
        onChangeText={(handicap) => setDraft((d) => ({ ...d, handicap }))}
        placeholder="e.g. 12, 8.4 or +2"
        keyboardType="numbers-and-punctuation"
        maxLength={5}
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

/**
 * Birth date: a row that opens the platform date picker (inline wheel on iOS,
 * a dialog on Android), with Clear to remove it.
 */
function BirthDateField({
  value,
  onChange,
}: {
  value: string | null
  onChange: (value: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const max = maxBirthDate()
  const ios = Platform.OS === 'ios'

  function openPicker() {
    // iOS's wheel only reports changes, so start it on a sensible day.
    if (ios && !value) onChange(defaultBirthDate(max))
    setOpen(true)
  }

  const pickerValue = birthDateToPicker(value ?? defaultBirthDate(max))

  return (
    <View style={styles.block}>
      <Text style={styles.label}>BIRTH DATE</Text>
      <View style={styles.dateRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Birth date"
          accessibilityValue={{ text: value ? formatBirthDate(value) : 'Not set' }}
          onPress={() => (open && ios ? setOpen(false) : openPicker())}
          style={[styles.input, styles.dateInput]}
        >
          <Text style={value ? styles.inputText : styles.placeholder}>
            {value ? formatBirthDate(value) : 'Not set'}
          </Text>
        </Pressable>
        {value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear birth date"
            hitSlop={8}
            onPress={() => {
              setOpen(false)
              onChange(null)
            }}
          >
            <Text style={styles.link}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <>
          <DateTimePicker
            testID="birth-date-picker"
            value={pickerValue}
            mode="date"
            display={ios ? 'spinner' : 'default'}
            minimumDate={birthDateToPicker(MIN_BIRTH_DATE)}
            maximumDate={birthDateToPicker(max)}
            accentColor={colors.brand}
            onValueChange={(_event, date) => {
              onChange(birthDateFromPicker(date))
              if (!ios) setOpen(false)
            }}
            onDismiss={() => setOpen(false)}
          />
          {ios ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Done choosing birth date"
              onPress={() => setOpen(false)}
              style={styles.done}
            >
              <Text style={styles.link}>Done</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </View>
  )
}

/** Where the picker starts when no birth date is set: Jan 1, 30 years ago. */
function defaultBirthDate(max: string) {
  const year = Number(max.slice(0, 4)) - 15
  return `${year}-01-01`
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
  inputText: { ...type.body, color: colors.foreground },
  placeholder: { ...type.body, color: colors.mutedForeground },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dateInput: { flex: 1 },
  link: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.brand },
  done: { alignSelf: 'flex-end', paddingVertical: spacing.sm },
  hint: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.mutedForeground },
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
