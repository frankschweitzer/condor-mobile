// Booking a caddie (MOB-2): tee-time choices near the one picked on the
// Caddies tab, the note, POST /bookings and its error messages, and the
// caddie's response window on the Booked screen.
//
// Hidden for the MVP: the 3-minute instant accept (API-BOOK-1) and booking
// ref codes (API-ACT-1).

import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'

import { api, type components } from '@/api'
import { ApiError } from '@/api/errors'
import { memberBookingsKey } from '@/components/member-rounds/bookings'
import { type AvailableCaddiesPage, memberCaddiesKeys } from './member-caddies'
import { localDate, type TeeSettings, teeSlots } from './tee-times'

export type CreatedBooking = components['schemas']['Booking']

export type BookInput = {
  clubId: string
  caddieId: string
  teeTime: string
  players: number
  notes: string | null
}

export const MAX_PLAYERS = 4
export const NOTES_MAX = 1000

/** Quick notes for the caddie (Figma 16:100). */
export const NOTE_CHIPS = [
  'First time at this course',
  'Prefer to walk',
  'Taking a cart',
  'Hosting guests',
] as const

/**
 * Up to `count` of the club's tee times (ISO instants) on the same club-local
 * day: the one passed in first, then the slots after it, then earlier ones if
 * the day runs out. Past slots are left out, and so is the passed time when
 * the club doesn't offer it (POST /bookings would refuse it).
 */
export function nearbyTeeTimes(
  teeTime: string,
  now: Date,
  timeZone: string,
  settings: TeeSettings,
  count = 4,
): string[] {
  const picked = new Date(teeTime)
  if (Number.isNaN(picked.getTime())) return []
  const pickedIso = picked.toISOString()
  const times = teeSlots(localDate(picked, timeZone), now, timeZone, settings).map((s) => s.teeTime)
  const from = times.filter((t) => t >= pickedIso)
  const earlier = times.filter((t) => t < pickedIso).reverse()
  return [...from, ...earlier].slice(0, count).sort()
}

/** The chips picked plus the free text, as one note; null when empty. */
export function buildNotes(chips: readonly string[], text: string): string | null {
  const parts = chips.map((c) => `${c}.`)
  const extra = text.trim()
  if (extra) parts.push(extra)
  const notes = parts.join(' ')
  return notes ? notes.slice(0, NOTES_MAX) : null
}

/** "Eleanor" from "Eleanor Whitfield". */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name
}

/** The caddie's rate at the club, from an available-caddies page already loaded. */
export function cachedRateCents(
  queryClient: QueryClient,
  clubId: string,
  caddieId: string,
): number | null {
  type Pages = { pages: AvailableCaddiesPage[] }
  for (const [, data] of queryClient.getQueriesData<Pages>({
    queryKey: ['available-caddies', clubId],
  })) {
    for (const page of data?.pages ?? []) {
      const hit = page.items.find((c) => c.id === caddieId)
      if (hit) return hit.suggestedRateCents ?? null
    }
  }
  return null
}

/**
 * POST /bookings. On success, refreshes My rounds and the available-caddies
 * lists (the caddie is no longer free at that time). When the club no longer
 * offers the tee time, refetches the club, whose tee times must have changed.
 */
export function useCreateBooking() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: BookInput): Promise<CreatedBooking> => {
      const { data, error, response } = await api.POST('/bookings', { body: input })
      if (error !== undefined || data === undefined) throw new ApiError(response.status, error)
      return data
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: memberBookingsKey }),
        queryClient.invalidateQueries({ queryKey: ['available-caddies'] }),
      ]),
    // Returned, so the button stays busy until the new tee times are in.
    onError: (err, input) =>
      isTeeTimeNotOffered(err)
        ? queryClient.invalidateQueries({ queryKey: memberCaddiesKeys.club(input.clubId) })
        : undefined,
  })
}

/** 422: the tee time isn't one of the club's slots (any more). */
export function isTeeTimeNotOffered(err: unknown): boolean {
  return err instanceof ApiError && err.code === 'tee_time_not_offered'
}

/**
 * A clear message for a failed POST /bookings. Codes come from condor-api's
 * createBookingRequest (services/bookings.ts) and its error middleware.
 */
export function bookingErrorMessage(err: unknown, caddieName: string): string {
  const name = firstName(caddieName)
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'caddie_unavailable':
        return `${name} was just booked for that time. Pick another tee time or caddie.`
      case 'caddie_not_available':
        return `${name} isn’t available at that tee time. Try another time.`
      case 'caddie_inactive':
        return `${name} isn’t taking loops right now. Pick another caddie.`
      case 'caddie_daily_loop_cap':
        return `${name} has reached the club’s daily loop limit. Try another day or caddie.`
      case 'caddie_not_on_roster':
        return `${name} isn’t on this club’s roster anymore.`
      case 'tee_time_in_past':
        return 'That tee time has passed. Pick a later one.'
      case 'tee_time_not_offered':
        return 'The club’s tee times have changed and that one is no longer offered. Pick another time.'
      case 'cannot_book_self':
        return 'You can’t book yourself as a caddie.'
      case 'membership_required':
        return 'You need an approved membership at this club to book.'
      case 'club_not_found':
        return 'We couldn’t find this club.'
      case 'caddie_not_found':
        return 'We couldn’t find this caddie.'
      case 'validation_failed':
      case 'invalid_json':
        return 'Something in this request isn’t valid. Check the tee time, players and note.'
    }
    if (err.status === 401) return 'Your session has expired. Sign in again.'
    if (err.status === 409) return `${name} can’t take this tee time. Try another time.`
  }
  return 'Couldn’t send your request. Check your connection and try again.'
}

/**
 * How long the caddie has left to respond, from the booking's expires_at:
 * "28 minutes", "1 minute", "less than a minute"; null once it has passed.
 */
export function timeLeft(expiresAt: string, now: number): string | null {
  const ms = new Date(expiresAt).getTime() - now
  if (!(ms > 0)) return null
  if (ms < 60_000) return 'less than a minute'
  const minutes = Math.ceil(ms / 60_000)
  if (minutes < 120) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
  const hours = Math.round(minutes / 60)
  return `about ${hours} hours`
}
