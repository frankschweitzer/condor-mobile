// Caddie Bookings tab (MOB-5): TanStack Query hooks over condor-api.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { api } from '@/api'
import { ApiError } from '@/api/errors'
import { sortForTab, TAB_STATUSES, type Booking, type BookingTab } from '@/lib/caddie-bookings'

/** Every key starts with 'caddie-bookings', so one invalidation refreshes them all. */
export const caddieBookingKeys = {
  all: ['caddie-bookings'] as const,
  tab: (tab: BookingTab) => ['caddie-bookings', 'tab', tab] as const,
  detail: (id: string) => ['caddie-bookings', 'detail', id] as const,
  reviewed: (id: string) => ['caddie-bookings', 'reviewed', id] as const,
}

/** Most bookings per status the tab loads (the API's page limit). */
const PAGE_LIMIT = 100

type Result<T> = { data?: T; error?: unknown; response: { status: number } }

function unwrap<T>({ data, error, response }: Result<T>): T {
  if (error !== undefined || data === undefined) throw new ApiError(response.status, error)
  return data
}

/** One tab's bookings: a GET per status, merged and sorted. */
export function useCaddieBookings(tab: BookingTab) {
  return useQuery({
    queryKey: caddieBookingKeys.tab(tab),
    queryFn: async () => {
      const pages = await Promise.all(
        TAB_STATUSES[tab].map(async (status) =>
          unwrap(
            await api.GET('/caddies/me/bookings', {
              params: { query: { status, limit: PAGE_LIMIT } },
            }),
          ),
        ),
      )
      return sortForTab(
        tab,
        pages.flatMap((page) => page.items),
      )
    },
  })
}

export function useCaddieBooking(id: string) {
  return useQuery({
    queryKey: caddieBookingKeys.detail(id),
    queryFn: async () => unwrap(await api.GET('/bookings/{id}', { params: { path: { id } } })),
  })
}

export type BookingAction = 'accept' | 'decline' | 'check-in' | 'complete'

async function postAction(action: BookingAction, id: string): Promise<Booking> {
  const params = { params: { path: { id } } }
  switch (action) {
    case 'accept':
      return unwrap(await api.POST('/bookings/{id}/accept', params))
    case 'decline':
      return unwrap(await api.POST('/bookings/{id}/decline', params))
    case 'check-in':
      return unwrap(await api.POST('/bookings/{id}/check-in', params))
    case 'complete':
      return unwrap(await api.POST('/bookings/{id}/complete', params))
  }
}

/** Accept, decline, check in or complete; refreshes every caddie booking list after. */
export function useBookingAction(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (action: BookingAction) => postAction(action, id),
    onSuccess: (booking) => {
      queryClient.setQueryData(caddieBookingKeys.detail(id), booking)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: caddieBookingKeys.all }),
  })
}

/**
 * Whether this caddie has reviewed the golfer of a booking. The API has no
 * read endpoint for caddie→golfer reviews, so this only knows about reviews
 * sent (or found to exist) in this app session.
 */
export function useReviewed(id: string): boolean {
  const query = useQuery({
    queryKey: caddieBookingKeys.reviewed(id),
    queryFn: () => false,
    staleTime: Infinity,
    gcTime: Infinity,
  })
  return query.data === true
}

export function useReviewGolfer(id: string) {
  const queryClient = useQueryClient()
  const markReviewed = () => queryClient.setQueryData(caddieBookingKeys.reviewed(id), true)
  return useMutation({
    mutationFn: async (input: { rating: number; comment: string }) => {
      const comment = input.comment.trim()
      return unwrap(
        await api.POST('/bookings/{id}/reviews', {
          params: { path: { id } },
          body: { rating: input.rating, comment: comment || null },
        }),
      )
    },
    onSuccess: markReviewed,
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'review_exists') markReviewed()
    },
  })
}

/** The current time, updated every `intervalMs` (for countdowns). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}
