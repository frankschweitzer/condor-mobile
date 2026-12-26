// Caddie Availability, "Your week" (Figma 15:126). Pick a day, then tap the
// start times you'll take, Whole day or Clear, then Save. Times are the club's
// local times, every half hour across its tee times. See src/lib/caddie/slots.ts
// for how picks become windows.
//
// Hidden for the MVP: the Figma intro's "For today, use Open to bookings on
// Home" (on-duty instant booking, API-CAD-1).

import Feather from '@expo/vector-icons/Feather'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import {
  type Affiliation,
  type AvailabilityWindow,
  type Occurrence,
  apiErrorMessage,
  useApplyWindowOps,
  useClub,
  useMyAffiliations,
  useMyOccurrences,
  useMyWindows,
} from '@/lib/caddie/queries'
import {
  type EditableWindow,
  NOON,
  type Step,
  type WindowOp,
  coveredSteps,
  daySteps,
  isPastStep,
  planDay,
  startsOn,
  toSpan,
} from '@/lib/caddie/slots'
import {
  type LocalDate,
  addDays,
  clockTime,
  dateKey,
  longDate,
  startOfWeek,
  weekdayShort,
  zonedDate,
  zonedInstant,
} from '@/lib/caddie/zoned'
import type { TeeSettings } from '@/lib/tee-times'
import { colors, fonts, spacing, type } from '@/theme'
import { BackLink, Button, StateView, screenStyles } from './ui'

/** How many weeks ahead the strip goes. */
const MAX_WEEKS_AHEAD = 8

export function AvailabilityScreen({ now = new Date() }: { now?: Date }) {
  const affiliations = useMyAffiliations()
  const approved = (affiliations.data ?? []).filter((a) => a.status === 'approved')
  const [clubId, setClubId] = useState<string | null>(null)
  const club = approved.find((a) => a.clubId === clubId) ?? approved[0]

  const back = () => (router.canGoBack() ? router.back() : router.replace('/caddie/home'))

  return (
    <SafeAreaView style={screenStyles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={screenStyles.content}>
        <BackLink label="Home" onPress={back} />
        <Text style={screenStyles.title} accessibilityRole="header">
          Your week
        </Text>
        <Text style={screenStyles.intro}>
          Pick a day, then tap the start times you’ll take. Members can book you for tee times
          within your available window(s).
        </Text>
        {affiliations.isPending || affiliations.isError || !club ? (
          <>
            <StateView
              loading={affiliations.isPending}
              error={
                affiliations.isError
                  ? apiErrorMessage(affiliations.error, 'Couldn’t load your clubs.')
                  : null
              }
              onRetry={() => void affiliations.refetch()}
              empty="You can set availability once a club approves you."
            />
            {!affiliations.isPending && !affiliations.isError ? (
              <Button
                label="Apply to a club"
                variant="outline"
                onPress={() => router.push('/caddie/apply')}
              />
            ) : null}
          </>
        ) : (
          <ClubWeek
            key={club.clubId}
            club={club}
            clubs={approved}
            onPickClub={setClubId}
            now={now}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

type Draft = Record<string, number[]>

function ClubWeek({
  club,
  clubs,
  onPickClub,
  now,
}: {
  club: Affiliation
  clubs: Affiliation[]
  onPickClub: (id: string) => void
  now: Date
}) {
  const tz = club.club.timezone
  const today = zonedDate(now, tz)
  const [weekOffset, setWeekOffset] = useState(0)
  const [selected, setSelected] = useState<LocalDate>(today)
  const [drafts, setDrafts] = useState<Draft>({})

  const weekStart = addDays(startOfWeek(today), weekOffset * 7)
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const from = zonedInstant(weekStart, 0, tz).toISOString()
  const to = zonedInstant(addDays(weekStart, 7), 0, tz).toISOString()

  const clubInfo = useClub(club.clubId)
  const windows = useMyWindows(club.clubId)
  const occurrences = useMyOccurrences(club.clubId, from, to)
  const save = useApplyWindowOps()

  const round = clubInfo.data?.defaultRoundMinutes ?? 0
  const loading = clubInfo.isPending || windows.isPending || occurrences.isPending
  const failed = clubInfo.isError || windows.isError || occurrences.isError

  const dayState = (date: LocalDate) =>
    describeDay({
      date,
      tz,
      club: clubInfo.data,
      now,
      occurrences: occurrences.data ?? [],
      windows: windows.data ?? [],
    })

  const current = dayState(selected)
  const key = dateKey(selected)
  // Only steps still shown: the club may change its tee times under a draft.
  const pickedOn = (k: string, state: DayState) =>
    drafts[k]?.filter((t) => state.steps.some((s) => s.minutes === t)) ?? state.saved
  const picked = new Set(pickedOn(key, current))
  const dirtyKeys = Object.keys(drafts).filter((k) => {
    const state = dayState(parseKey(k))
    return !sameSet(pickedOn(k, state), state.saved)
  })
  const dirty = dirtyKeys.length > 0

  const setPicked = (next: Set<number>) =>
    setDrafts((d) => ({ ...d, [key]: [...next].sort((a, b) => a - b) }))

  const toggle = (slot: number) => {
    const next = new Set(picked)
    if (next.has(slot)) next.delete(slot)
    else next.add(slot)
    setPicked(next)
  }

  const onSave = () => {
    const ops: WindowOp[] = dirtyKeys.flatMap((k) => {
      const s = dayState(parseKey(k))
      return planDay({
        steps: s.steps,
        roundMinutes: round,
        // Recurring windows already cover locked times; past times can't be booked.
        picked: pickedOn(k, s).filter((t) => !s.locked.has(t) && !s.past.has(t)),
        existing: s.editable,
        now,
      })
    })
    save.mutate({ clubId: club.clubId, ops }, { onSuccess: () => setDrafts({}) })
  }

  const goWeek = (delta: number) => {
    const next = weekOffset + delta
    setWeekOffset(next)
    const start = addDays(startOfWeek(today), next * 7)
    setSelected(next === 0 ? today : start)
  }

  const times = current.steps.map((s) => s.minutes)
  const morning = times.filter((t) => t < NOON)
  const afternoon = times.filter((t) => t >= NOON)
  const openCount = [...picked].filter((t) => !current.past.has(t)).length

  return (
    <View style={styles.week}>
      {clubs.length > 1 ? (
        <View style={styles.chips} accessibilityRole="radiogroup">
          {clubs.map((c) => {
            const on = c.clubId === club.clubId
            return (
              <Pressable
                key={c.clubId}
                accessibilityRole="radio"
                accessibilityState={{ selected: on, disabled: dirty && !on }}
                disabled={dirty && !on}
                onPress={() => onPickClub(c.clubId)}
                style={[styles.chip, on && styles.chipOn, dirty && !on && styles.disabled]}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{c.club.name}</Text>
              </Pressable>
            )
          })}
        </View>
      ) : (
        <Text style={styles.clubName}>{club.club.name}</Text>
      )}

      <View style={styles.weekNav}>
        <IconButton
          icon="chevron-left"
          label="Previous week"
          disabled={weekOffset === 0 || dirty}
          onPress={() => goWeek(-1)}
        />
        <View style={styles.strip}>
          {days.map((d) => {
            const on = dateKey(d) === key
            const past = dateKey(d) < dateKey(today)
            return (
              <Pressable
                key={dateKey(d)}
                accessibilityRole="button"
                accessibilityLabel={longDate(d)}
                accessibilityState={{ selected: on, disabled: past }}
                disabled={past}
                onPress={() => setSelected(d)}
                style={styles.day}
              >
                <Text style={styles.dayName}>{weekdayShort(d)}</Text>
                <View style={[styles.dayCircle, on && styles.dayCircleOn]}>
                  <Text style={[styles.dayNum, on && styles.dayNumOn, past && styles.pastText]}>
                    {d.day}
                  </Text>
                </View>
              </Pressable>
            )
          })}
        </View>
        <IconButton
          icon="chevron-right"
          label="Next week"
          disabled={weekOffset >= MAX_WEEKS_AHEAD || dirty}
          onPress={() => goWeek(1)}
        />
      </View>
      <View style={screenStyles.rule} />

      <View style={styles.dayHeader}>
        <Text style={styles.dayTitle}>{longDate(selected)}</Text>
        <Text style={styles.openCount}>{openCount} open</Text>
      </View>

      {loading || failed ? (
        <StateView
          loading={loading && !failed}
          error={failed ? 'Couldn’t load your availability.' : null}
          onRetry={() => {
            void clubInfo.refetch()
            void windows.refetch()
            void occurrences.refetch()
          }}
        />
      ) : (
        <>
          <View style={styles.row}>
            <Button
              label="Whole day"
              variant="outline"
              compact
              onPress={() =>
                setPicked(new Set(times.filter((t) => !current.past.has(t) || picked.has(t))))
              }
            />
            <Button
              label="Clear"
              variant="outline"
              compact
              onPress={() =>
                setPicked(
                  new Set([...picked].filter((t) => current.locked.has(t) || current.past.has(t))),
                )
              }
            />
          </View>
          <SlotSection
            title="Morning"
            slots={morning}
            picked={picked}
            state={current}
            onToggle={toggle}
          />
          <SlotSection
            title="Afternoon"
            slots={afternoon}
            picked={picked}
            state={current}
            onToggle={toggle}
          />
          {current.locked.size > 0 ? (
            <Text style={styles.note}>
              Times marked ↻ come from repeating availability and can’t be changed here.
            </Text>
          ) : null}
          <Text style={styles.note}>
            Times are local to {club.club.name}. Each one covers every tee time in its half hour. A
            tee time is open when you’re free for the whole round (
            {Math.round((round / 60) * 10) / 10} hours).
          </Text>
        </>
      )}

      {dirty || save.isError ? (
        <View style={styles.saveBar}>
          {save.isError ? (
            <Text style={styles.error} accessibilityRole="alert">
              {apiErrorMessage(save.error, 'Couldn’t save your availability. Try again.')}
            </Text>
          ) : null}
          {dirty ? (
            <>
              <Text style={styles.note}>
                {dirtyKeys.length === 1
                  ? 'Unsaved changes.'
                  : `Unsaved changes on ${dirtyKeys.length} days.`}
              </Text>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Button label="Save" onPress={onSave} busy={save.isPending} />
                </View>
                <View style={styles.flex}>
                  <Button
                    label="Discard"
                    variant="outline"
                    onPress={() => {
                      setDrafts({})
                      save.reset()
                    }}
                    disabled={save.isPending}
                  />
                </View>
              </View>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

type DayState = {
  /** The steps shown. */
  steps: Step[]
  /** Steps the saved windows make bookable. */
  saved: number[]
  /** Steps covered by recurring windows alone (not editable here). */
  locked: Set<number>
  /** Steps whose tee times are all gone (today only). */
  past: Set<number>
  /** One-off windows on this day that the editor may change or delete. */
  editable: EditableWindow[]
}

export function describeDay(opts: {
  date: LocalDate
  tz: string
  /** Undefined until it has loaded: no steps yet. */
  club: (TeeSettings & { defaultRoundMinutes: number }) | undefined
  now: Date
  occurrences: Occurrence[]
  windows: AvailabilityWindow[]
}): DayState {
  const { date, tz, club, now } = opts
  const steps = club ? daySteps(date, tz, club) : []
  const round = club?.defaultRoundMinutes ?? 0
  const recurring = new Set(opts.windows.filter((w) => w.recurrenceRule).map((w) => w.id))
  const repeating = opts.occurrences.filter((o) => recurring.has(o.availabilityId))
  return {
    steps,
    saved: coveredSteps(opts.occurrences.map(toSpan), steps, round),
    locked: new Set(coveredSteps(repeating.map(toSpan), steps, round)),
    past: new Set(steps.filter((s) => isPastStep(s, now)).map((s) => s.minutes)),
    editable: opts.windows
      .filter(
        (w) =>
          !w.recurrenceRule &&
          startsOn(w.startAt, date, tz) &&
          new Date(w.endAt).getTime() > now.getTime(),
      )
      .map(({ id, startAt, endAt }) => ({ id, startAt, endAt })),
  }
}

function SlotSection({
  title,
  slots,
  picked,
  state,
  onToggle,
}: {
  title: string
  slots: number[]
  picked: Set<number>
  state: DayState
  onToggle: (slot: number) => void
}) {
  // A club may only have tee times on one side of noon.
  if (slots.length === 0) return null
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{title.toUpperCase()}</Text>
      <View style={styles.grid}>
        {slots.map((t) => {
          const on = picked.has(t)
          const locked = state.locked.has(t)
          const past = state.past.has(t)
          const label = clockTime(t)
          return (
            <Pressable
              key={t}
              accessibilityRole="checkbox"
              accessibilityLabel={label}
              accessibilityState={{ checked: on, disabled: locked || past }}
              disabled={locked || past}
              onPress={() => onToggle(t)}
              style={({ pressed }) => [
                styles.slot,
                on && styles.slotOn,
                (locked || past) && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.slotText, on && styles.slotTextOn]}>
                {locked ? `↻ ${label}` : label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

function IconButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'chevron-left' | 'chevron-right'
  label: string
  disabled?: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={[styles.iconButton, disabled && styles.hidden]}
    >
      <Feather name={icon} size={18} color={colors.mutedForeground} />
    </Pressable>
  )
}

function sameSet(a: number[], b: number[]) {
  return a.length === b.length && a.every((t) => b.includes(t))
}

function parseKey(k: string): LocalDate {
  const [year, month, day] = k.split('-').map(Number)
  return { year: year!, month: month!, day: day! }
}

const styles = StyleSheet.create({
  week: { gap: spacing.lg },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    backgroundColor: colors.card,
  },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.sans, fontSize: 15, color: colors.foreground },
  chipTextOn: { color: colors.brandForeground },
  clubName: { ...type.label, color: colors.mutedForeground },
  weekNav: { flexDirection: 'row', alignItems: 'center' },
  iconButton: { padding: 4 },
  hidden: { opacity: 0.25 },
  strip: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6, minWidth: 40 },
  dayName: {
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1,
    color: colors.mutedForeground,
  },
  dayCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleOn: { backgroundColor: colors.brand },
  dayNum: { fontFamily: fonts.serif, fontSize: 24, color: colors.foreground },
  dayNumOn: { color: colors.brandForeground },
  pastText: { opacity: 0.35 },
  dayHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  dayTitle: {
    fontFamily: fonts.serif,
    fontSize: 28,
    lineHeight: 34,
    color: colors.foreground,
    flex: 1,
  },
  openCount: { fontFamily: fonts.sans, fontSize: 14, color: colors.mutedForeground },
  row: { flexDirection: 'row', gap: spacing.sm },
  section: { gap: spacing.sm },
  sectionLabel: { ...type.label, letterSpacing: 2, color: colors.mutedForeground },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slot: {
    width: '31%',
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  slotText: { fontFamily: fonts.sans, fontSize: 17, color: colors.foreground },
  slotTextOn: { color: colors.brandForeground },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.7 },
  note: { ...type.body, fontSize: 14, color: colors.mutedForeground },
  error: { ...type.body, fontSize: 14, color: colors.destructive },
  saveBar: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
})
