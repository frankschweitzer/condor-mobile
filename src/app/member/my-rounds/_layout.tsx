import { Stack } from 'expo-router'

import { colors } from '@/theme'

/** My rounds tab: the list, then a round's detail pushed on top. */
export default function MyRoundsStack() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    />
  )
}
