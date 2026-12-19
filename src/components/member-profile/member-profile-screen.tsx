// Member Profile tab: name, handicap and home club (PATCH /golfers/me), then
// MOB-7's account block (role switcher, sign out).

import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { AccountSection } from '@/components/account-section'
import {
  ErrorState,
  InlineError,
  Loading,
  MemberHeader,
  PrimaryButton,
  TextButton,
  memberStyles,
} from '@/components/member-rounds/ui'
import { useMe } from '@/lib/me'
import { colors, fonts, radius, spacing, type } from '@/theme'
import {
  type ClubSummary,
  golferErrorMessage,
  handicapText,
  parseHandicap,
  useClubName,
  useClubSearch,
  useUpdateGolfer,
  validateGolfer,
} from './golfer-profile'

type Golfer = { name: string; handicap: number | null; homeClubId: string | null }

export function MemberProfileScreen() {
  const me = useMe()
  const golfer = me.data?.golfer

  let details
  if (me.isPending) details = <Loading label="Loading your profile" />
  else if (me.isError)
    details = (
      <ErrorState
        message="Couldn’t load your profile. Check your connection and try again."
        onRetry={() => me.refetch()}
      />
    )
  else if (golfer) details = <GolferForm golfer={golfer} />
  else details = null

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <MemberHeader eyebrow="Profile" />
        <View style={styles.body}>
          <Text style={memberStyles.title} accessibilityRole="header">
            Profile
          </Text>
          {details}
          <AccountSection role="member" />
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

function GolferForm({ golfer }: { golfer: Golfer }) {
  const update = useUpdateGolfer()
  const [name, setName] = useState(golfer.name)
  const [handicap, setHandicap] = useState(handicapText(golfer.handicap))
  const [club, setClub] = useState<{ id: string; name?: string } | null>(
    golfer.homeClubId ? { id: golfer.homeClubId } : null,
  )
  const [problem, setProblem] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const dirty =
    name.trim() !== golfer.name ||
    handicap.trim() !== handicapText(golfer.handicap) ||
    (club?.id ?? null) !== golfer.homeClubId

  function edited<T>(set: (v: T) => void) {
    return (v: T) => {
      setSaved(false)
      setProblem(null)
      update.reset()
      set(v)
    }
  }

  function save() {
    const invalid = validateGolfer({ name, handicap })
    if (invalid) return setProblem(invalid)
    const h = parseHandicap(handicap)
    update.mutate(
      {
        name: name.trim(),
        handicap: 'value' in h ? h.value : null,
        homeClubId: club?.id ?? null,
      },
      { onSuccess: () => setSaved(true) },
    )
  }

  return (
    <View style={styles.form}>
      <FormField label="Name" value={name} onChangeText={edited(setName)} autoComplete="name" />
      <FormField
        label="Handicap"
        value={handicap}
        onChangeText={edited(setHandicap)}
        placeholder="e.g. 12.4"
        keyboardType="numbers-and-punctuation"
        hint="Use + for a plus handicap. Leave empty if you don’t have one."
      />
      <HomeClub value={club} onChange={edited(setClub)} />

      <InlineError
        message={problem ?? (update.isError ? golferErrorMessage(update.error) : null)}
      />
      {saved && !dirty ? (
        <Text style={styles.saved} accessibilityLiveRegion="polite">
          Saved.
        </Text>
      ) : null}
      <PrimaryButton
        label="Save profile"
        onPress={save}
        busy={update.isPending}
        disabled={!dirty}
      />
    </View>
  )
}

type FieldProps = {
  label: string
  value: string
  onChangeText: (v: string) => void
  placeholder?: string
  hint?: string
  keyboardType?: 'default' | 'numbers-and-punctuation'
  autoComplete?: 'name'
}

function FormField({ label, hint, ...input }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={memberStyles.label}>{label.toUpperCase()}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.mutedForeground}
        selectionColor={colors.brand}
        style={styles.input}
        {...input}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  )
}

function useDebounced(value: string, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

type ClubValue = { id: string; name?: string } | null

/** Shows the home club, or a club search to pick one. */
function HomeClub({ value, onChange }: { value: ClubValue; onChange: (c: ClubValue) => void }) {
  const [picking, setPicking] = useState(false)
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query)
  const search = useClubSearch(debounced)
  const savedName = useClubName(value && !value.name ? value.id : null)
  const name = value?.name ?? savedName.data

  function pick(club: ClubSummary) {
    onChange({ id: club.id, name: club.name })
    setPicking(false)
    setQuery('')
  }

  return (
    <View style={styles.field}>
      <Text style={memberStyles.label}>HOME CLUB</Text>
      {picking ? (
        <View style={styles.picker}>
          <TextInput
            accessibilityLabel="Search clubs"
            placeholder="Search by club name or city"
            placeholderTextColor={colors.mutedForeground}
            selectionColor={colors.brand}
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            autoFocus
            autoCorrect={false}
          />
          {debounced.trim().length < 2 ? null : search.isPending ? (
            <Text style={styles.hint}>Searching…</Text>
          ) : search.isError ? (
            <Text style={styles.hint}>Couldn’t search clubs. Try again.</Text>
          ) : search.data.length === 0 ? (
            <Text style={styles.hint}>No clubs match “{debounced.trim()}”.</Text>
          ) : (
            search.data.map((club) => (
              <Pressable
                key={club.id}
                accessibilityRole="button"
                accessibilityLabel={`Choose ${club.name}`}
                onPress={() => pick(club)}
                style={({ pressed }) => [styles.result, pressed && styles.pressed]}
              >
                <Text style={styles.resultName}>{club.name}</Text>
                <Text style={styles.hint}>{club.address}</Text>
              </Pressable>
            ))
          )}
          <TextButton label="Close search" onPress={() => setPicking(false)} />
        </View>
      ) : (
        <View style={styles.clubRow}>
          <Text style={[styles.clubName, !value && styles.none]}>
            {value ? (name ?? 'Loading…') : 'None'}
          </Text>
          <View style={styles.clubActions}>
            <TextButton
              label={value ? 'Change' : 'Choose club'}
              tone="brand"
              onPress={() => setPicking(true)}
            />
            {value ? <TextButton label="Remove" onPress={() => onChange(null)} /> : null}
          </View>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: spacing.xl },
  body: { padding: spacing.lg, paddingTop: 36, gap: spacing.lg },
  form: { gap: spacing.lg },
  field: { gap: spacing.sm },
  input: {
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.foreground,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    minHeight: 52,
  },
  hint: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.mutedForeground },
  picker: { gap: spacing.sm },
  result: {
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  resultName: { ...type.body, color: colors.foreground },
  pressed: { opacity: 0.6 },
  clubRow: { gap: spacing.sm },
  clubName: { ...type.body, color: colors.foreground },
  none: { color: colors.mutedForeground },
  clubActions: { flexDirection: 'row', gap: spacing.lg },
  saved: { ...type.body, color: colors.brand },
})
