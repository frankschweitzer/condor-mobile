import { useLocalSearchParams } from 'expo-router'

import { BookSheet } from '@/components/book/book-sheet'

/** Book sheet (MOB-2), opened from Book with `caddieId`, `clubId` and `teeTime` (ISO instant). */
export default function BookScreen() {
  const { caddieId, clubId, teeTime } = useLocalSearchParams<{
    caddieId: string
    clubId: string
    teeTime: string
  }>()
  return <BookSheet caddieId={caddieId ?? ''} clubId={clubId ?? ''} teeTime={teeTime ?? ''} />
}
