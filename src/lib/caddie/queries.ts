// condor-api queries and mutations for the caddie Home and Availability
// screens (MOB-4), through the generated client and TanStack Query.

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, type components } from '@/api'
import { ApiError } from '@/api/errors'
import type { WindowOp } from './slots'

export type Affiliation = components['schemas']['CaddieAffiliationView']
export type Booking = components['schemas']['BookingView']
export type ClubSummary = components['schemas']['ClubSummary']
export type AvailabilityWindow = components['schemas']['Availability']
export type Occurrence = components['schemas']['AvailabilityOccurrence']

const PAGE_MAX = 100

export const caddieKeys = {
  affiliations: ['caddie', 'affiliations'] as const,
  bookings: (status: string) => ['caddie', 'bookings', status] as const,
  club: (id: string) => ['clubs', id] as const,
  clubSearch: (query: string) => ['clubs', 'search', query] as const,
  windows: (clubId: string) => ['caddie', 'availability', 'windows', clubId] as const,
  occurrences: (clubId: string, from: string, to: string) =>
    ['caddie', 'availability', 'occurrences', clubId, from, to] as const,
  availability: ['caddie', 'availability'] as const,
}

/** All of the caddie's clubs, any status (one page of up to 100 is plenty). */
export function useMyAffiliations() {
  return useQuery({
    queryKey: caddieKeys.affiliations,
    queryFn: async (): Promise<Affiliation[]> => {
      const { data, error, response } = await api.GET('/caddies/me/affiliations', {
        params: { query: { limit: PAGE_MAX } },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data.items
    },
  })
}

/** The caddie's bookings in one status, latest tee time first. */
export function useMyBookings(status: 'requested' | 'confirmed') {
  return useQuery({
    queryKey: caddieKeys.bookings(status),
    queryFn: async () => {
      const { data, error, response } = await api.GET('/caddies/me/bookings', {
        params: { query: { status, limit: PAGE_MAX } },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return { items: data.items, more: data.page.nextOffset !== null }
    },
  })
}

/** The soonest booking whose tee time is still ahead. */
export function nextLoop(bookings: Booking[], now = new Date()): Booking | null {
  return (
    bookings
      .filter((b) => new Date(b.teeTime) > now)
      .sort((a, b) => a.teeTime.localeCompare(b.teeTime))[0] ?? null
  )
}

/** Set (cents) or clear (null) the caddie's suggested rate at a club. */
export function useSetRate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { clubId: string; suggestedRateCents: number | null }) => {
      const { data, error, response } = await api.PUT('/caddies/me/clubs/{id}/rate', {
        params: { path: { id: input.clubId } },
        body: { suggestedRateCents: input.suggestedRateCents },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: caddieKeys.affiliations }),
  })
}

/** GET /clubs search, 20 at a time. */
export function useClubSearch(query: string) {
  return useInfiniteQuery({
    queryKey: caddieKeys.clubSearch(query),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await api.GET('/clubs', {
        params: { query: { query: query || undefined, limit: 20, offset: pageParam } },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
    getNextPageParam: (last) => last.page.nextOffset ?? undefined,
  })
}

/** Apply to a club's caddie roster. */
export function useApplyToClub() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { clubId: string; suggestedRateCents?: number | null }) => {
      const { data, error, response } = await api.POST('/clubs/{id}/affiliations', {
        params: { path: { id: input.clubId } },
        body:
          input.suggestedRateCents === undefined
            ? {}
            : { suggestedRateCents: input.suggestedRateCents },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: caddieKeys.affiliations }),
  })
}

/** Public club info; the Availability screen needs its round length and tee times. */
export function useClub(clubId: string | undefined) {
  return useQuery({
    queryKey: caddieKeys.club(clubId ?? 'none'),
    enabled: !!clubId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error, response } = await api.GET('/clubs/{id}', {
        params: { path: { id: clubId! } },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
  })
}

/** Every stored window at a club (all pages). */
export function useMyWindows(clubId: string | undefined) {
  return useQuery({
    queryKey: caddieKeys.windows(clubId ?? 'none'),
    enabled: !!clubId,
    queryFn: async (): Promise<AvailabilityWindow[]> => {
      const items: AvailabilityWindow[] = []
      let offset: number | null = 0
      while (offset !== null) {
        const res = await api.GET('/caddies/me/availability', {
          params: { query: { clubId: clubId!, limit: PAGE_MAX, offset } },
        })
        if (res.error || !res.data) throw new ApiError(res.response.status, res.error)
        const page: components['schemas']['AvailabilityPage'] = res.data
        items.push(...page.items)
        offset = page.page.nextOffset
      }
      return items
    },
  })
}

/** The club's windows expanded into occurrences in [from, to). */
export function useMyOccurrences(clubId: string | undefined, from: string, to: string) {
  return useQuery({
    queryKey: caddieKeys.occurrences(clubId ?? 'none', from, to),
    enabled: !!clubId,
    queryFn: async (): Promise<Occurrence[]> => {
      const { data, error, response } = await api.GET('/caddies/me/availability/occurrences', {
        params: { query: { from, to, clubId: clubId! } },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data.items
    },
  })
}

/** Runs a day's window changes in order, then refetches availability. */
export function useApplyWindowOps() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { clubId: string; ops: WindowOp[] }) => {
      for (const op of input.ops) {
        if (op.kind === 'delete') {
          const { error, response } = await api.DELETE('/caddies/me/availability/{id}', {
            params: { path: { id: op.id } },
          })
          // 404: already gone, which is what we wanted.
          if (error && response.status !== 404) throw new ApiError(response.status, error)
        } else if (op.kind === 'update') {
          const { error, response } = await api.PATCH('/caddies/me/availability/{id}', {
            params: { path: { id: op.id } },
            body: { startAt: op.startAt, endAt: op.endAt },
          })
          if (error) throw new ApiError(response.status, error)
        } else {
          const { error, response } = await api.POST('/caddies/me/availability', {
            body: { clubId: input.clubId, startAt: op.startAt, endAt: op.endAt },
          })
          if (error) throw new ApiError(response.status, error)
        }
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: caddieKeys.availability }),
  })
}

/** "$85" for 8500; "$85.50" for 8550. */
export function formatRate(cents: number | null | undefined): string | null {
  if (cents == null) return null
  return cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`
}

/** "85" or "85.50" → cents; null for blank; undefined when not a valid rate. */
export function parseRate(text: string): number | null | undefined {
  const t = text.trim().replace(/^\$/, '')
  if (t === '') return null
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return undefined
  const cents = Math.round(Number(t) * 100)
  return cents <= 100_000 ? cents : undefined
}

/** A short message for a failed request. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'affiliation_not_approved':
        return 'This club hasn’t approved you yet.'
      case 'affiliation_pending':
        return 'You’ve already applied to this club.'
      case 'affiliation_approved':
        return 'You’re already on this club’s roster.'
      case 'window_in_past':
        return 'Some of those times have already passed.'
      default:
        if (err.status === 0 || err.status >= 500) return fallback
        return err.message || fallback
    }
  }
  return fallback
}
