// Handicap text for golfers (MOB-3) and caddies (MOB-9). The API stores a
// number from -10 to 54 with one decimal; a plus handicap is negative.

/** Parses a handicap field. Empty is "no handicap"; the API allows -10 to 54. */
export function parseHandicap(text: string): { value: number | null } | { error: string } {
  const t = text.trim().replace(',', '.')
  if (!t) return { value: null }
  // A plus handicap ("+2") is stored as a negative number.
  const n = t.startsWith('+') ? -Number(t.slice(1)) : Number(t)
  if (!Number.isFinite(n) || !/^[+-]?\d+(\.\d)?$/.test(t)) {
    return { error: 'Enter your handicap as a number, like 12 or 8.4.' }
  }
  if (n < -10 || n > 54) return { error: 'Handicap must be between +10 and 54.' }
  return { value: n }
}

/** How a stored handicap reads: -2 is "+2", null is "". */
export function handicapText(value: number | null | undefined) {
  if (value === null || value === undefined) return ''
  return value < 0 ? `+${-value}` : String(value)
}
