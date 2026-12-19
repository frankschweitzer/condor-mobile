// Member Caddies tab data (MOB-1): clubs, memberships, available caddies,
// caddie profiles, reviews and favorites, through TanStack Query.

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import { api, type components } from '@/api'
import { ApiError } from '@/api/errors'
import { meQueryKey, useMe } from './me'
import type { Me } from './roles'
import { useSession } from './session'

export type ClubSummary = components['schemas']['ClubSummary']
export type GolferMembership = components['schemas']['GolferMembershipView']
export type AvailableCaddie = components['schemas']['AvailableCaddie']
export type AvailableCaddiesPage = components['schemas']['AvailableCaddiesPage']
export type PublicCaddie = components['schemas']['PublicCaddie']
export type CaddieReview = components['schemas']['CaddieReview']
export type PublicClub = components['schemas']['PublicClub']

export const CLUB_PAGE_SIZE = 20
export const CADDIE_PAGE_SIZE = 20
export const REVIEW_PAGE_SIZE = 10

/** openapi-fetch result → data, or an ApiError. */
function unwrap<T>(result: { data?: T; error?: unknown; response: { status: number } }): T {
  if (result.error !== undefined || result.data === undefined) {
    throw new ApiError(result.response.status, result.error)
  }
  return result.data
}

export const memberCaddiesKeys = {
  memberships: ['golfer-memberships'] as const,
  clubs: (query: string) => ['clubs', query] as const,
  club: (id: string) => ['club', id] as const,
  available: (clubId: string, teeTime: string) => ['available-caddies', clubId, teeTime] as const,
  caddie: (id: string) => ['caddie', id] as const,
  reviews: (id: string) => ['caddie-reviews', id] as const,
}

/** All of the golfer's memberships (pending, active and revoked). */
export function useMyMemberships() {
  return useQuery({
    queryKey: memberCaddiesKeys.memberships,
    queryFn: async () => {
      const items: GolferMembership[] = []
      let offset: number | null = 0
      // A golfer belongs to a handful of clubs; read every page anyway.
      while (offset !== null) {
        const page: components['schemas']['GolferMembershipPage'] = unwrap(
          await api.GET('/golfers/me/memberships', {
            params: { query: { limit: 100, offset } },
          }),
        )
        items.push(...page.items)
        offset = page.page.nextOffset
      }
      return items
    },
  })
}

export function activeMemberships(items: GolferMembership[] | undefined) {
  return (items ?? []).filter((m) => m.status === 'active')
}

/** Club search, one page at a time ("Load more"). */
export function useClubSearch(query: string) {
  const trimmed = query.trim()
  return useInfiniteQuery({
    queryKey: memberCaddiesKeys.clubs(trimmed),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET('/clubs', {
          params: {
            query: {
              limit: CLUB_PAGE_SIZE,
              offset: pageParam,
              ...(trimmed ? { query: trimmed } : {}),
            },
          },
        }),
      ),
    getNextPageParam: (last) => last.page.nextOffset ?? undefined,
    placeholderData: keepPreviousData,
  })
}

/** POST /clubs/{id}/memberships, then refresh the membership list. */
export function useRequestToJoin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (clubId: string) => {
      const { error, response } = await api.POST('/clubs/{id}/memberships', {
        params: { path: { id: clubId } },
        body: { role: 'member' },
      })
      // 409: a membership already exists; the refetch below shows it.
      if (error && response.status !== 409) throw new ApiError(response.status, error)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: memberCaddiesKeys.memberships }),
  })
}

/** Public club info (time zone, round length). */
export function useClub(clubId: string | undefined) {
  return useQuery({
    queryKey: memberCaddiesKeys.club(clubId ?? ''),
    enabled: !!clubId,
    staleTime: 10 * 60_000,
    queryFn: async () =>
      unwrap(await api.GET('/clubs/{id}', { params: { path: { id: clubId! } } })),
  })
}

/** Caddies available at a club for a tee time (an ISO instant). */
export function useAvailableCaddies(clubId: string | undefined, teeTime: string | undefined) {
  return useInfiniteQuery({
    queryKey: memberCaddiesKeys.available(clubId ?? '', teeTime ?? ''),
    enabled: !!clubId && !!teeTime,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET('/clubs/{id}/caddies/available', {
          params: {
            path: { id: clubId! },
            query: { tee_time: teeTime!, limit: CADDIE_PAGE_SIZE, offset: pageParam },
          },
        }),
      ),
    getNextPageParam: (last) => last.page.nextOffset ?? undefined,
  })
}

export function useCaddie(id: string) {
  return useQuery({
    queryKey: memberCaddiesKeys.caddie(id),
    queryFn: async () => unwrap(await api.GET('/caddies/{id}', { params: { path: { id } } })),
  })
}

export function useCaddieReviews(id: string) {
  return useInfiniteQuery({
    queryKey: memberCaddiesKeys.reviews(id),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET('/caddies/{id}/reviews', {
          params: { path: { id }, query: { limit: REVIEW_PAGE_SIZE, offset: pageParam } },
        }),
      ),
    getNextPageParam: (last) => last.page.nextOffset ?? undefined,
  })
}

/** Whether a caddie is a favorite, from GET /me (golfer.favoriteCaddieIds). */
export function useIsFavorite(caddieId: string): boolean | undefined {
  const me = useMe()
  return me.data?.golfer?.favoriteCaddieIds.includes(caddieId)
}

/**
 * PUT / DELETE /golfers/me/favorites/{caddieId}. Updates GET /me and the
 * available-caddies pages right away, and rolls back on failure.
 */
export function useToggleFavorite() {
  const queryClient = useQueryClient()
  const { user } = useSession()
  const meKey = meQueryKey(user?.uid)

  return useMutation({
    mutationFn: async ({ caddieId, favorite }: { caddieId: string; favorite: boolean }) => {
      const options = { params: { path: { caddieId } } }
      const result = favorite
        ? await api.PUT('/golfers/me/favorites/{caddieId}', options)
        : await api.DELETE('/golfers/me/favorites/{caddieId}', options)
      return unwrap(result).favoriteCaddieIds
    },
    onMutate: async ({ caddieId, favorite }) => {
      await queryClient.cancelQueries({ queryKey: meKey })
      const previousMe = queryClient.getQueryData<Me>(meKey)
      if (previousMe?.golfer) {
        const ids = previousMe.golfer.favoriteCaddieIds.filter((id) => id !== caddieId)
        if (favorite) ids.push(caddieId)
        queryClient.setQueryData<Me>(meKey, {
          ...previousMe,
          golfer: { ...previousMe.golfer, favoriteCaddieIds: ids },
        })
      }
      setAvailableFavorite(queryClient, caddieId, favorite)
      return { previousMe }
    },
    onError: (_err, { caddieId, favorite }, context) => {
      if (context?.previousMe) queryClient.setQueryData(meKey, context.previousMe)
      setAvailableFavorite(queryClient, caddieId, !favorite)
    },
    onSuccess: (ids) => {
      const current = queryClient.getQueryData<Me>(meKey)
      if (current?.golfer) {
        queryClient.setQueryData<Me>(meKey, {
          ...current,
          golfer: { ...current.golfer, favoriteCaddieIds: ids },
        })
      }
    },
  })
}

type AvailablePages = { pages: AvailableCaddiesPage[]; pageParams: unknown[] }

function setAvailableFavorite(
  queryClient: ReturnType<typeof useQueryClient>,
  caddieId: string,
  favorite: boolean,
) {
  queryClient.setQueriesData<AvailablePages>({ queryKey: ['available-caddies'] }, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((c) => (c.id === caddieId ? { ...c, favorite } : c)),
          })),
        }
      : data,
  )
}

/** "$95" from cents; null when the caddie has no rate at the club. */
export function formatRate(cents: number | null | undefined): string | null {
  if (cents === null || cents === undefined) return null
  const dollars = cents / 100
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`
}

/** "4.9", or "New" when there are no reviews yet. */
export function formatRating(avg: number, count: number): string {
  return count === 0 ? 'New' : avg.toFixed(1)
}

export function experienceText(years: number): string {
  if (years <= 0) return 'New to caddying'
  return `${years} ${years === 1 ? 'season' : 'seasons'} caddying`
}

/** A short message for a failed request. */
export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.code === 'membership_required') return 'You need an approved membership at this club.'
    if (err.status === 404) return 'We couldn’t find that.'
  }
  return fallback
}
