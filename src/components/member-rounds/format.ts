// Tee time and rate formatting for the member rounds screens. Times are shown
// in the club's time zone, since that's where the round is played.

function safeZone(timeZone: string | undefined) {
  if (!timeZone) return undefined
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return timeZone
  } catch {
    return undefined
  }
}

/** "MONDAY, DECEMBER 7" (Figma 16:231). */
export function formatTeeDay(iso: string, timeZone?: string) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: safeZone(timeZone),
  })
    .format(new Date(iso))
    .toUpperCase()
}

/** "10:00 AM" (Figma 16:232). */
export function formatTeeTime(iso: string, timeZone?: string) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: safeZone(timeZone),
  })
    .format(new Date(iso))
    .replace(/\u202f/g, ' ')
}

/** "$95", or "$95.50" when there are cents; null when no rate is set. */
export function formatRate(cents: number | null) {
  if (cents === null) return null
  const dollars = cents / 100
  return `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`
}
