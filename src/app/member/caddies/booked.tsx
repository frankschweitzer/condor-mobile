import { useLocalSearchParams } from 'expo-router'

import { BookedScreen } from '@/components/book/booked-screen'

/** Booked (MOB-2): shown after POST /bookings, with the new booking's `id`. */
export default function Booked() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <BookedScreen id={id ?? ''} />
}
