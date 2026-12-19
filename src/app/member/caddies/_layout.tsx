import { Stack } from 'expo-router'

import { colors } from '@/theme'

// The list sits under Book, so a deep link to Book still opens as a sheet.
export const unstable_settings = { anchor: 'index' }

/** Caddies tab: the list, a caddie's profile, joining a club, Book (a sheet) and Booked. */
export default function CaddiesStack() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="book" options={{ presentation: 'modal' }} />
    </Stack>
  )
}
