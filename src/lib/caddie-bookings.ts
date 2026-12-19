// Caddie Bookings tab (MOB-5): pure helpers, so they are easy to test.

import type { components } from '@/api'
import { ApiError } from '@/api/errors'

export type Booking = components['schemas']['BookingView']
export type BookingStatus = Booking['status']

export type BookingTab = 'requests' | 'upcoming' | 'past'

export const BOOKING_TABS: { key: BookingTab; title: string }[] = [
  { key: 'requests', title: 'Requests' },
  { key: 'upcoming', title: 'Upcoming' },
  { key: 'past', title: 'Past' },
]

/** Which statuses each tab lists (GET /caddies/me/bookings?status=). */
export const TAB_STATUSES: Record<BookingTab, BookingStatus[]> = {
  requests: ['requested'],
  upcoming: ['confirmed', 'checked_in'],
  past: ['completed', 'no_show', 'cancelled', 'declined'],
}

export function isBookingTab(value: unknown): value is BookingTab {
  return value === 'requests' || value === 'upcoming' || value === 'past'
}

/** The tab a booking belongs on. */
export function tabForStatus(status: BookingStatus): BookingTab {
  return (Object.keys(TAB_STATUSES) as BookingTab[]).find((tab) =>
    TAB_STATUSES[tab].includes(status),
  )!
}

/** Requests and Upcoming: soonest first. Past: latest first. */
export function sortForTab(tab: BookingTab, bookings: Booking[]): Booking[] {
  const sign = tab === 'past' ? -1 : 1
  return [...bookings].sort((a, b) => sign * (Date.parse(a.teeTime) - Date.parse(b.teeTime)))
}

/** condor-api's CHECK_IN_OPENS_MINUTES. */
export const CHECK_IN_OPENS_MINUTES = 60

export function checkInOpensAt(booking: Pick<Booking, 'teeTime'>): Date {
  return new Date(Date.parse(booking.teeTime) - CHECK_IN_OPENS_MINUTES * 60_000)
}

export function isCheckInOpen(booking: Pick<Booking, 'teeTime'>, now: number): boolean {
  return now >= checkInOpensAt(booking).getTime()
}

/** "SATURDAY, DECEMBER 5" in the club's timezone. */
export function formatDayLabel(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
    .format(new Date(iso))
    .toUpperCase()
}

/** "8:10 AM" in the club's timezone. */
export function formatClubTime(at: string | Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(typeof at === 'string' ? new Date(at) : at)
}

/** "$85", or "$85.50" when there are cents. */
export function formatRate(cents: number | null): string | null {
  if (cents === null) return null
  const dollars = cents / 100
  return `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`
}

/**
 * Time left to answer a request: "1h 05m", "4:09", or null once it has
 * expired (or when the booking has no deadline).
 */
export function formatTimeLeft(expiresAt: string | null, now: number): string | null {
  if (!expiresAt) return null
  const ms = Date.parse(expiresAt) - now
  if (ms <= 0) return null
  const totalSeconds = Math.ceil(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function isExpired(booking: Pick<Booking, 'expiresAt'>, now: number): boolean {
  return !!booking.expiresAt && Date.parse(booking.expiresAt) <= now
}

export const STATUS_LABEL: Record<BookingStatus, string> = {
  requested: 'Request',
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  completed: 'Completed',
  no_show: 'No-show',
  cancelled: 'Cancelled',
  declined: 'Declined',
}

/** A friendly message for a failed booking action. */
export function bookingErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'check_in_not_open':
        return `Check-in isn’t open yet. It opens ${CHECK_IN_OPENS_MINUTES} minutes before tee time.`
      case 'booking_expired':
        return 'This request has expired, so it can’t be accepted.'
      case 'tee_time_passed':
        return 'The tee time has passed.'
      case 'invalid_transition':
        return 'This booking has changed. Pull to refresh.'
      case 'booking_not_found':
        return 'This booking is no longer available.'
      case 'booking_action_forbidden':
        return 'You can’t do that for this booking.'
      case 'review_exists':
        return 'You’ve already reviewed this round.'
      case 'booking_not_completed':
        return 'You can review once the round is completed.'
      case 'validation_failed':
        return 'Check what you entered and try again.'
    }
    if (error.status === 401) return 'Your session has expired. Sign in again.'
  }
  return 'Something went wrong. Check your connection and try again.'
}

/** Push `data.type` values that send a caddie to a booking. */
const CADDIE_PUSH_TYPES = new Set(['booking.requested', 'booking.assigned', 'booking.cancelled'])

/**
 * Where a tapped push should go, from the data condor-api sends
 * (`{ type: 'booking.<event>', bookingId, status }`, see condor-api
 * src/notifications/notifier.ts). Only caddie pushes are handled here.
 */
export function caddiePushLink(data: unknown): `/caddie/bookings/${string}` | null {
  if (typeof data !== 'object' || data === null) return null
  const { type, bookingId } = data as Record<string, unknown>
  if (typeof type !== 'string' || !CADDIE_PUSH_TYPES.has(type)) return null
  if (typeof bookingId !== 'string' || !/^[0-9a-f-]{36}$/i.test(bookingId)) return null
  return `/caddie/bookings/${bookingId}`
}
