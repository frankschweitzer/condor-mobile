import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'

import {
  type Affiliation,
  apiErrorMessage,
  formatRate,
  parseRate,
  useSetRate,
} from '@/lib/caddie/queries'
import { colors, fonts, spacing, type } from '@/theme'
import { Button, Card, StatusBadge } from './ui'

/** One club on Home: status, and the suggested rate the caddie can edit. */
export function ClubRow({ affiliation }: { affiliation: Affiliation }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const setRate = useSetRate()
  const rate = formatRate(affiliation.suggestedRateCents)
  const canEdit = affiliation.status !== 'removed'

  const startEdit = () => {
    setText(
      affiliation.suggestedRateCents == null
        ? ''
        : String(affiliation.suggestedRateCents / 100).replace(/\.(\d)$/, '.$10'),
    )
    setError(null)
    setEditing(true)
  }

  const save = () => {
    const cents = parseRate(text)
    if (cents === undefined) {
      setError('Enter a rate in dollars, up to $1,000.')
      return
    }
    setError(null)
    setRate.mutate(
      { clubId: affiliation.clubId, suggestedRateCents: cents },
      {
        onSuccess: () => setEditing(false),
        onError: (err) => setError(apiErrorMessage(err, 'Couldn’t save your rate. Try again.')),
      },
    )
  }

  return (
    <Card>
      <View style={styles.header}>
        <Text style={styles.name}>{affiliation.club.name}</Text>
        <StatusBadge status={affiliation.status} />
      </View>
      {editing ? (
        <View style={styles.edit}>
          <Text style={styles.label}>SUGGESTED RATE PER ROUND ($)</Text>
          <TextInput
            accessibilityLabel={`Suggested rate at ${affiliation.club.name}`}
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            placeholder="e.g. 85"
            placeholderTextColor={colors.mutedForeground}
            style={styles.input}
            autoFocus
          />
          {error ? (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button label="Save rate" compact onPress={save} busy={setRate.isPending} />
            <Button
              label="Cancel"
              compact
              variant="outline"
              onPress={() => setEditing(false)}
              disabled={setRate.isPending}
            />
          </View>
        </View>
      ) : (
        <View style={styles.rateRow}>
          <Text style={styles.rate}>
            {rate ? `${rate} / round · shown to members` : 'No suggested rate yet'}
          </Text>
          {canEdit ? (
            <Button
              label={rate ? 'Edit rate' : 'Set rate'}
              compact
              variant="outline"
              onPress={startEdit}
            />
          ) : null}
        </View>
      )}
      {affiliation.status === 'pending' ? (
        <Text style={styles.note}>Waiting for the club to approve you.</Text>
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: {
    fontFamily: fonts.serif,
    fontSize: 24,
    lineHeight: 28,
    color: colors.foreground,
    flex: 1,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rate: { ...type.body, color: colors.mutedForeground, flex: 1 },
  edit: { gap: spacing.sm },
  label: { ...type.label, color: colors.mutedForeground },
  input: {
    fontFamily: fonts.sans,
    fontSize: 18,
    color: colors.foreground,
    borderBottomWidth: 1,
    borderBottomColor: colors.input,
    paddingVertical: 6,
  },
  actions: { flexDirection: 'row', gap: spacing.sm },
  error: { ...type.body, fontSize: 14, color: colors.destructive },
  note: { ...type.body, fontSize: 14, color: colors.mutedForeground },
})
