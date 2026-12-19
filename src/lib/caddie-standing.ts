// Data for the caddie Standing tab (MOB-6): reviews and loops completed.

import { useInfiniteQuery, useQuery } from '@tanstack/react-query'

import { api, type components } from '@/api'
import { ApiError } from '@/api/errors'

export type CaddieReview = components['schemas']['CaddieReview']
type CaddieReviewPage = components['schemas']['CaddieReviewPage']

export const REVIEWS_PAGE_SIZE = 20

export const caddieReviewsQueryKey = (caddieId: string | undefined) =>
  ['caddies', caddieId ?? 'none', 'reviews'] as const

/** Golfers' reviews of a caddie, newest first, a page at a time. */
export function useCaddieReviews(caddieId: string | undefined) {
  return useInfiniteQuery({
    queryKey: caddieReviewsQueryKey(caddieId),
    enabled: !!caddieId,
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<CaddieReviewPage> => {
      const { data, error, response } = await api.GET('/caddies/{id}/reviews', {
        params: {
          path: { id: caddieId! },
          query: { limit: REVIEWS_PAGE_SIZE, offset: pageParam },
        },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
    getNextPageParam: (last) => last.page.nextOffset ?? undefined,
  })
}

export const caddieAffiliationsQueryKey = ['caddies', 'me', 'affiliations', 'standing'] as const

/**
 * Loops completed across all of the caddie's clubs. The API counts loops per
 * club affiliation (`loopsCompleted`), so this adds them up. One page of 100
 * covers any real caddie.
 */
export function useLoopsCompleted(enabled: boolean) {
  return useQuery({
    queryKey: caddieAffiliationsQueryKey,
    enabled,
    queryFn: async (): Promise<number> => {
      const { data, error, response } = await api.GET('/caddies/me/affiliations', {
        params: { query: { limit: 100 } },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data.items.reduce((sum, a) => sum + a.loopsCompleted, 0)
    },
  })
}

/** "4.8", or an em dash before the first review. */
export function formatRating(avg: number, count: number): string {
  return count > 0 ? avg.toFixed(1) : '—'
}

export function reviewCountLabel(count: number): string {
  if (count === 0) return 'No reviews yet'
  return `From ${count} review${count === 1 ? '' : 's'}`
}

/** "October 2026", as in Figma. */
export function formatReviewMonth(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

/** Five stars, filled up to the rating. */
export function stars(rating: number): string {
  const n = Math.max(0, Math.min(5, Math.round(rating)))
  return '★'.repeat(n) + '☆'.repeat(5 - n)
}
