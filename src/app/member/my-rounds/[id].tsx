import { useLocalSearchParams } from 'expo-router'

import { BookingDetailScreen } from '@/components/member-rounds/booking-detail-screen'

export default function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <BookingDetailScreen id={id ?? ''} />
}
