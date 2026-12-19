import { Stack } from 'expo-router'

import { colors } from '@/theme'

/** Caddies tab: the list, a caddie's profile, joining a club and Book. */
export default function CaddiesStack() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    />
  )
}
