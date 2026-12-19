import { useLocalSearchParams } from 'expo-router'

import { PlaceholderScreen } from '@/components/placeholder-screen'

/**
 * Where "Book" leads. MOB-2 builds the booking sheet here; it receives
 * `caddieId`, `clubId` and `teeTime` (ISO instant) as search params.
 */
export default function BookScreen() {
  useLocalSearchParams<{ caddieId: string; clubId: string; teeTime: string }>()
  return <PlaceholderScreen title="Book a caddie" ticket="MOB-2" />
}
