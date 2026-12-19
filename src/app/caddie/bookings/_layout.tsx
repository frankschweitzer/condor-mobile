import { Stack } from 'expo-router'

import { colors } from '@/theme'

// The list stays under a booking opened from a push, so Back returns to it.
export const unstable_settings = { initialRouteName: 'index' }

/** Caddie Bookings tab: the list and a booking's detail. */
export default function CaddieBookingsLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    />
  )
}
