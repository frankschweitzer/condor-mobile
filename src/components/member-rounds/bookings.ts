// Member (golfer) bookings: list, detail, actions and the caddie review.
// TanStack Query hooks over the generated API client.

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'

import { api, type components } from '@/api'
import { ApiError } from '@/api/errors'

export type Booking = components['schemas']['BookingView']
export type BookingStatus = Booking['status']
export type BookingAction = 'cancel' | 'complete' | 'no-show'

const PAGE_SIZE = 50

export const memberBookingsKey = ['golfers', 'me', 'bookings'] as const
export const bookingKey = (id: string) => ['bookings', id] as const
const reviewedKey = (id: string) => ['golfers', 'me', 'reviewed', id] as const

/** Still on the calendar (or waiting on the member); the rest are history. */
const ACTIVE: readonly BookingStatus[] = ['requested', 'confirmed', 'checked_in']

export function isUpcoming(booking: Pick<Booking, 'status'>) {
  return ACTIVE.includes(booking.status)
}

/**
 * Splits the list (latest tee time first, as the API sends it) into
 * Upcoming, soonest first, and Past, latest first.
 */
export function splitRounds(bookings: Booking[]) {
  const upcoming = bookings
    .filter(isUpcoming)
    .sort((a, b) => Date.parse(a.teeTime) - Date.parse(b.teeTime))
  const past = bookings.filter((b) => !isUpcoming(b))
  return { upcoming, past }
}

/** GET /golfers/me/bookings, one page at a time. */
export function useMemberBookings() {
  return useInfiniteQuery({
    queryKey: memberBookingsKey,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await api.GET('/golfers/me/bookings', {
        params: { query: { limit: PAGE_SIZE, offset: pageParam } },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
    getNextPageParam: (last) => last.page.nextOffset ?? undefined,
    select: (data) => data.pages.flatMap((p) => p.items),
  })
}

/** GET /bookings/{id}. */
export function useBooking(id: string) {
  return useQuery({
    queryKey: bookingKey(id),
    enabled: !!id,
    queryFn: async (): Promise<Booking> => {
      const { data, error, response } = await api.GET('/bookings/{id}', {
        params: { path: { id } },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
  })
}

async function runAction(id: string, action: BookingAction): Promise<Booking> {
  const opts = { params: { path: { id } } }
  const { data, error, response } =
    action === 'cancel'
      ? await api.POST('/bookings/{id}/cancel', opts)
      : action === 'complete'
        ? await api.POST('/bookings/{id}/complete', opts)
        : await api.POST('/bookings/{id}/no-show', opts)
  if (error || !data) throw new ApiError(response.status, error)
  return data
}

function refreshBooking(queryClient: QueryClient, id: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: bookingKey(id) }),
    queryClient.invalidateQueries({ queryKey: memberBookingsKey }),
  ])
}

/** POST /bookings/{id}/cancel | complete | no-show. */
export function useBookingAction(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (action: BookingAction) => runAction(id, action),
    onSuccess: (booking) => {
      queryClient.setQueryData(bookingKey(id), booking)
      return queryClient.invalidateQueries({ queryKey: memberBookingsKey })
    },
    // A 409 means the booking moved on: show the latest state.
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) return refreshBooking(queryClient, id)
    },
  })
}

export type ReviewInput = { rating: number; comment: string }

/**
 * Whether this member reviewed the booking in this app session. The API has
 * no read for a member's own reviews, so a 409 review_exists also sets it.
 */
export function useReviewed(id: string) {
  return useQuery({
    queryKey: reviewedKey(id),
    queryFn: () => false,
    staleTime: Infinity,
    gcTime: Infinity,
  })
}

/** POST /bookings/{id}/reviews. */
export function useReviewCaddie(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ rating, comment }: ReviewInput) => {
      const trimmed = comment.trim()
      const { data, error, response } = await api.POST('/bookings/{id}/reviews', {
        params: { path: { id } },
        body: { rating, comment: trimmed ? trimmed : null },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
    onSuccess: (review) => {
      queryClient.setQueryData(reviewedKey(id), true)
      // The caddie's rating changed.
      return queryClient.invalidateQueries({ queryKey: ['caddies'] }).then(() => review)
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'review_exists') {
        queryClient.setQueryData(reviewedKey(id), true)
      }
    },
  })
}

/** What the member can do with a booking right now. */
export function allowedActions(booking: Pick<Booking, 'status' | 'teeTime'>, now = Date.now()) {
  const teed = Date.parse(booking.teeTime) <= now
  switch (booking.status) {
    case 'requested':
      return { cancel: true, complete: false, noShow: false, review: false }
    case 'confirmed':
      // Cancel until the tee time; after it, the caddie can be reported a no-show.
      return { cancel: !teed, complete: false, noShow: teed, review: false }
    case 'checked_in':
      return { cancel: false, complete: true, noShow: false, review: false }
    case 'completed':
      return { cancel: false, complete: false, noShow: false, review: true }
    default:
      return { cancel: false, complete: false, noShow: false, review: false }
  }
}

export const STATUS_LABEL: Record<BookingStatus, string> = {
  requested: 'Requested',
  confirmed: 'Confirmed',
  declined: 'Declined',
  cancelled: 'Cancelled',
  checked_in: 'Checked in',
  completed: 'Completed',
  no_show: 'Caddie no-show',
}

/** A clear message for a failed action or review, using the API's error codes. */
export function actionErrorMessage(err: unknown): string {
  if (!(err instanceof ApiError)) {
    return 'Something went wrong. Check your connection and try again.'
  }
  const details = (err.details ?? {}) as { status?: string }
  const now = details.status && details.status in STATUS_LABEL
  switch (err.code) {
    case 'invalid_transition':
      return now
        ? `This round is now ${STATUS_LABEL[details.status as BookingStatus].toLowerCase()}, so that’s no longer possible.`
        : 'This round has changed, so that’s no longer possible.'
    case 'tee_time_passed':
      return 'The tee time has passed, so this round can’t be cancelled. If your caddie didn’t show, report a no-show.'
    case 'tee_time_not_reached':
      return 'You can report a no-show once the tee time has passed.'
    case 'booking_expired':
      return 'This request expired before the caddie answered.'
    case 'booking_not_completed':
      return 'You can review your caddie once the round is completed.'
    case 'review_exists':
      return 'You’ve already reviewed this round.'
    case 'booking_not_found':
      return 'This round couldn’t be found.'
    case 'booking_action_forbidden':
      return 'You can’t do that for this round.'
    case 'validation_failed':
      return 'Check your review and try again.'
  }
  if (err.status === 409) return 'This round has changed. Pull to refresh and try again.'
  return 'Something went wrong. Try again.'
}
