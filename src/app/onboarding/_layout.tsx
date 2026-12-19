import { Stack } from 'expo-router'

import { colors } from '@/theme'

/** Signed in, creating a member or caddie profile. */
export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.brand } }}
    />
  )
}
