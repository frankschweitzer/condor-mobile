// Book sheet (Figma 16:100): tee time, players and an optional note, then
// POST /bookings. On success, replaces itself with the Booked screen.

import { useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { type ReactNode, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { BackLink } from '@/components/caddies/back-link'
import { Button, Eyebrow, Loading, Message } from '@/components/caddies/ui'
import { formatTeeTime } from '@/components/member-rounds/format'
import {
  bookingErrorMessage,
  buildNotes,
  cachedRateCents,
  firstName,
  isTeeTimeNotOffered,
  MAX_PLAYERS,
  NOTE_CHIPS,
  nearbyTeeTimes,
  NOTES_MAX,
  useCreateBooking,
} from '@/lib/book-caddie'
import { errorMessage, formatRate, useCaddie, useClub } from '@/lib/member-caddies'
import type { TeeSettings } from '@/lib/tee-times'
import { colors, fonts, radius, spacing } from '@/theme'

type Props = { caddieId: string; clubId: string; teeTime: string }

export function BookSheet({ caddieId, clubId, teeTime }: Props) {
  const caddie = useCaddie(caddieId)
  const club = useClub(clubId)
  const close = () => (router.canGoBack() ? router.back() : router.replace('/member/caddies'))

  if (!caddieId || !clubId || !teeTime) {
    return (
      <Frame onClose={close}>
        <Message
          tone="error"
          title="Pick a tee time first"
          body="Choose a tee time and a caddie on the Caddies tab."
        />
      </Frame>
    )
  }
  if (caddie.isPending || club.isPending) {
    return (
      <Frame onClose={close}>
        <Loading label="Loading booking" />
      </Frame>
    )
  }
  // A failed refetch keeps the club already loaded, and the form with it.
  if (!caddie.data || !club.data) {
    const err = caddie.isError ? caddie.error : club.error
    return (
      <Frame onClose={close}>
        <Message
          tone="error"
          title="Couldn’t load this booking"
          body={errorMessage(err, 'Check your connection and try again.')}
          action={{
            label: 'Try again',
            onPress: () => {
              if (caddie.isError) caddie.refetch()
              if (club.isError) club.refetch()
            },
          }}
        />
      </Frame>
    )
  }

  return (
    <BookForm
      caddieId={caddieId}
      caddieName={caddie.data.name}
      clubId={clubId}
      clubName={club.data.name}
      timeZone={club.data.timezone}
      settings={club.data}
      teeTime={teeTime}
      onClose={close}
    />
  )
}

type FormProps = {
  caddieId: string
  caddieName: string
  clubId: string
  clubName: string
  timeZone: string
  settings: TeeSettings
  teeTime: string
  onClose: () => void
}

function BookForm({
  caddieId,
  caddieName,
  clubId,
  clubName,
  timeZone,
  settings,
  teeTime,
  onClose,
}: FormProps) {
  const queryClient = useQueryClient()
  const [now] = useState(() => new Date())
  const choices = useMemo(
    () => nearbyTeeTimes(teeTime, now, timeZone, settings),
    [teeTime, now, timeZone, settings],
  )
  const [picked, setPicked] = useState<string | null>(teeTime)
  // Null until the golfer picks, when the club doesn't offer the time passed in.
  const selected = choices.find((c) => c === picked) ?? null
  const [players, setPlayers] = useState(1)
  const [chips, setChips] = useState<string[]>([])
  const [text, setText] = useState('')
  const create = useCreateBooking()

  const name = firstName(caddieName)
  const rate = formatRate(cachedRateCents(queryClient, clubId, caddieId))
  const subtitle = rate ? `${clubName} · ${rate} per round, paid to ${name} directly` : clubName

  const toggleChip = (chip: string) =>
    setChips((list) => (list.includes(chip) ? list.filter((c) => c !== chip) : [...list, chip]))

  const pick = (iso: string) => {
    setPicked(iso)
    // The message was about the time picked before.
    if (create.isError) create.reset()
  }

  const submit = () => {
    if (!selected) return
    create.mutate(
      { clubId, caddieId, teeTime: selected, players, notes: buildNotes(chips, text) },
      {
        onSuccess: (booking) =>
          router.replace({ pathname: '/member/caddies/booked', params: { id: booking.id } }),
        onError: (err) => {
          if (isTeeTimeNotOffered(err)) setPicked(null)
        },
      },
    )
  }

  return (
    <Frame onClose={onClose}>
      <View style={styles.rule} />
      <Text style={styles.title} accessibilityRole="header">
        Book {name}
      </Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <Eyebrow>TEE TIME</Eyebrow>
      <View style={styles.grid}>
        {choices.map((iso) => (
          <TeeTile
            key={iso}
            time={formatTeeTime(iso, timeZone)}
            day={formatShortDay(iso, timeZone)}
            selected={iso === selected}
            onPress={() => pick(iso)}
          />
        ))}
      </View>
      {choices.length === 0 ? (
        <Text style={styles.subtitle}>
          No tee times left that day. Go back and pick another day.
        </Text>
      ) : selected === null && !create.isError ? (
        <Text style={styles.subtitle}>
          The club doesn’t offer the time you picked. Pick another one.
        </Text>
      ) : null}

      <Eyebrow>PLAYERS</Eyebrow>
      <View style={styles.row}>
        {Array.from({ length: MAX_PLAYERS }, (_, i) => i + 1).map((n) => (
          <Pill
            key={n}
            label={String(n)}
            selected={n === players}
            onPress={() => setPlayers(n)}
            accessibilityLabel={`${n} ${n === 1 ? 'player' : 'players'}`}
            square
          />
        ))}
      </View>

      <Text style={styles.noteHeading}>
        A NOTE FOR {name.toUpperCase()} <Text style={styles.optional}>(optional)</Text>
      </Text>
      <View style={styles.wrap}>
        {NOTE_CHIPS.map((chip) => (
          <Pill
            key={chip}
            label={chip}
            selected={chips.includes(chip)}
            onPress={() => toggleChip(chip)}
          />
        ))}
      </View>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder="Anything else?"
        placeholderTextColor={colors.mutedForeground}
        accessibilityLabel={`Note for ${name}`}
        maxLength={NOTES_MAX}
        multiline
      />

      {create.isError ? (
        <Text style={styles.error} accessibilityRole="alert">
          {bookingErrorMessage(create.error, caddieName)}
        </Text>
      ) : null}

      <View style={styles.row}>
        <Button
          label="Confirm booking"
          onPress={submit}
          busy={create.isPending}
          disabled={!selected}
        />
      </View>
    </Frame>
  )
}

function Frame({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BackLink onPress={onClose} label="Cancel" />
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}

function TeeTile({
  time,
  day,
  selected,
  onPress,
}: {
  time: string
  day: string
  selected: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tee time ${time}, ${day}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, selected && styles.selected, pressed && styles.pressed]}
    >
      <Text style={[styles.tileTime, selected && styles.onBrand]}>{time}</Text>
      <Text style={[styles.tileDay, selected && styles.onBrand]}>{day}</Text>
    </Pressable>
  )
}

function Pill({
  label,
  selected,
  onPress,
  accessibilityLabel,
  square,
}: {
  label: string
  selected: boolean
  onPress: () => void
  accessibilityLabel?: string
  square?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        square && styles.pillSquare,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.pillText, selected && styles.onBrand]}>{label}</Text>
    </Pressable>
  )
}

/** "Mon, Dec 7" in the club's zone. */
function formatShortDay(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone,
  }).format(new Date(iso))
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  rule: { width: 48, height: 1, backgroundColor: colors.gold, marginTop: spacing.sm },
  title: { fontFamily: fonts.serif, fontSize: 44, lineHeight: 50, color: colors.foreground },
  subtitle: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: colors.mutedForeground },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 72,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    justifyContent: 'center',
    gap: 2,
  },
  tileTime: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 28, color: colors.foreground },
  tileDay: { fontFamily: fonts.sans, fontSize: 13, color: colors.mutedForeground },
  row: { flexDirection: 'row', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillSquare: { minWidth: 56, borderRadius: radius.button },
  pillText: { fontFamily: fonts.sans, fontSize: 16, color: colors.mutedForeground },
  selected: { backgroundColor: colors.brand, borderColor: colors.brand },
  onBrand: { color: colors.brandForeground },
  pressed: { opacity: 0.7 },
  noteHeading: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 20,
    letterSpacing: 2.3,
    color: colors.mutedForeground,
  },
  optional: { letterSpacing: 0.5 },
  input: {
    minHeight: 72,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.card,
    padding: spacing.md,
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.foreground,
    textAlignVertical: 'top',
  },
  error: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.destructive },
})
