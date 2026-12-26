// Tee times on the member Caddies tab. A club on the defaults has 49 a day, too
// many for one row: pick the hour, then the time within it.

import { ScrollView, StyleSheet, View } from 'react-native'

import { groupByHour, type TeeSlot } from '@/lib/tee-times'
import { Chip } from './ui'

/** Up to this many times fit one row that is still quick to scan. */
const ONE_ROW_MAX = 12

type Props = {
  slots: TeeSlot[]
  selected: TeeSlot
  /** Called with the slot's minutes after local midnight. */
  onPick: (minutes: number) => void
}

export function TeeTimePicker({ slots, selected, onPick }: Props) {
  if (slots.length <= ONE_ROW_MAX) {
    return <TimeRow slots={slots} selected={selected} onPick={onPick} />
  }
  const hours = groupByHour(slots)
  const current = hours.find((h) => h.slots.some((s) => s.minutes === selected.minutes))
  return (
    <View style={styles.rows}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {hours.map((h) => (
          <Chip
            key={h.hour}
            label={h.label}
            selected={h === current}
            // The hour's first time, so one tap already shows caddies.
            onPress={() => {
              if (h !== current) onPick(h.slots[0]!.minutes)
            }}
            accessibilityLabel={`${h.label} tee times`}
          />
        ))}
      </ScrollView>
      {current ? (
        // Keyed by hour: each hour's times start scrolled to the left.
        <TimeRow key={current.hour} slots={current.slots} selected={selected} onPick={onPick} />
      ) : null}
    </View>
  )
}

function TimeRow({ slots, selected, onPick }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {slots.map((s) => (
        <Chip
          key={s.minutes}
          label={s.label}
          selected={s.minutes === selected.minutes}
          onPress={() => onPick(s.minutes)}
          accessibilityLabel={`Tee time ${s.label}`}
        />
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
  row: { gap: 8 },
})
