import Feather from '@expo/vector-icons/Feather'
import { Pressable, StyleSheet, Text } from 'react-native'

import { colors, fonts } from '@/theme'

export function BackLink({ onPress, label = 'Back' }: { onPress: () => void; label?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Feather name="chevron-left" size={20} color={colors.brand} />
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  text: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.brand },
  pressed: { opacity: 0.7 },
})
