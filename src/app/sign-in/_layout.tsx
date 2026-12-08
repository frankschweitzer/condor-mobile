import { Stack } from 'expo-router'

import { colors } from '@/theme'

/** Signed-out screens: Choose role, then member or caddie sign-in. */
export default function SignInLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.brand } }}
    />
  )
}
