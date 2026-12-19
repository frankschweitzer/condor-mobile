// Member review of the caddie after a completed round (POST /bookings/{id}/reviews).

import Feather from '@expo/vector-icons/Feather'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'

import { colors, fonts, radius, spacing, type } from '@/theme'
import { actionErrorMessage, useReviewCaddie, useReviewed } from './bookings'
import { InlineError, PrimaryButton, memberStyles } from './ui'

const MAX_COMMENT = 2000

export function ReviewForm({ bookingId, caddieName }: { bookingId: string; caddieName: string }) {
  const reviewed = useReviewed(bookingId)
  const review = useReviewCaddie(bookingId)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')

  if (reviewed.data) {
    return (
      <View style={styles.box}>
        <Text style={memberStyles.label}>REVIEW</Text>
        <Text style={styles.done}>
          {review.isSuccess
            ? `Thanks — your review of ${caddieName} is in.`
            : `You’ve reviewed ${caddieName} for this round.`}
        </Text>
      </View>
    )
  }

  return (
    <View style={styles.box}>
      <Text style={memberStyles.label}>REVIEW YOUR CADDIE</Text>
      <Text style={styles.prompt}>How was your round with {caddieName}?</Text>

      <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`}
            accessibilityState={{ checked: rating === n }}
            hitSlop={6}
            onPress={() => setRating(n)}
          >
            <Feather name="star" size={32} color={n <= rating ? colors.gold : colors.input} />
          </Pressable>
        ))}
      </View>

      <TextInput
        accessibilityLabel="Comment (optional)"
        placeholder="Add a comment (optional)"
        placeholderTextColor={colors.mutedForeground}
        value={comment}
        onChangeText={setComment}
        maxLength={MAX_COMMENT}
        multiline
        style={styles.comment}
        selectionColor={colors.brand}
      />

      <InlineError message={review.isError ? actionErrorMessage(review.error) : null} />
      <PrimaryButton
        label="Submit review"
        onPress={() => review.mutate({ rating, comment })}
        busy={review.isPending}
        disabled={rating === 0}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.md },
  prompt: { ...type.body, color: colors.foreground },
  done: { ...type.body, color: colors.foreground },
  stars: { flexDirection: 'row', gap: spacing.md },
  comment: {
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.foreground,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.button,
    padding: spacing.md,
    minHeight: 96,
    textAlignVertical: 'top',
  },
})
