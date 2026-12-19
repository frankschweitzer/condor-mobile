// The caddie reviews the golfer after a completed round
// (POST /bookings/{id}/reviews). Caddie-specific: MOB-3 has the golfer's form.
import Feather from '@expo/vector-icons/Feather'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'

import { bookingErrorMessage } from '@/lib/caddie-bookings'
import { useReviewed, useReviewGolfer } from '@/lib/caddie-bookings-queries'
import { colors, fonts, radius, spacing, type } from '@/theme'
import { ActionButton, ErrorText } from './ui'

const MAX_COMMENT = 2000

export function ReviewGolferForm({
  bookingId,
  golferName,
}: {
  bookingId: string
  golferName: string
}) {
  const reviewed = useReviewed(bookingId)
  const review = useReviewGolfer(bookingId)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')

  if (reviewed) {
    return (
      <View style={styles.box}>
        <Text style={styles.title}>Thanks for your review</Text>
        <Text style={styles.text}>Your review of {golferName} is saved.</Text>
      </View>
    )
  }

  return (
    <View style={styles.box}>
      <Text style={styles.title} accessibilityRole="header">
        Review {golferName}
      </Text>
      <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Rating">
        {[1, 2, 3, 4, 5].map((value) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={`${value} star${value > 1 ? 's' : ''}`}
            accessibilityState={{ checked: rating === value }}
            hitSlop={6}
            onPress={() => setRating(value)}
          >
            <Feather name="star" size={30} color={value <= rating ? colors.gold : colors.input} />
          </Pressable>
        ))}
      </View>
      <TextInput
        accessibilityLabel="Comment (optional)"
        placeholder="Anything worth sharing? (optional)"
        placeholderTextColor={colors.mutedForeground}
        style={styles.input}
        value={comment}
        onChangeText={setComment}
        multiline
        maxLength={MAX_COMMENT}
      />
      <View style={styles.row}>
        <ActionButton
          label="Submit review"
          disabled={rating === 0}
          busy={review.isPending}
          onPress={() => review.mutate({ rating, comment })}
        />
      </View>
      {review.isError ? <ErrorText>{bookingErrorMessage(review.error)}</ErrorText> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    margin: spacing.lg,
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, color: colors.foreground },
  text: { ...type.body, color: colors.mutedForeground },
  stars: { flexDirection: 'row', gap: spacing.sm + 4 },
  input: {
    ...type.body,
    minHeight: 96,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.button,
    padding: spacing.md - 4,
    color: colors.foreground,
  },
  row: { flexDirection: 'row' },
})
