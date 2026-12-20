// Member profile: PATCH /golfers/me, and the club lookups for the home club.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, type components } from '@/api'
import { ApiError } from '@/api/errors'
import { parseHandicap } from '@/lib/handicap'

export { handicapText, parseHandicap } from '@/lib/handicap'

export type GolferPatch = { name: string; handicap: number | null; homeClubId: string | null }
export type ClubSummary = components['schemas']['ClubSummary']

export function validateGolfer(values: { name: string; handicap: string }) {
  if (!values.name.trim()) return 'Enter your name as the club knows you.'
  const h = parseHandicap(values.handicap)
  return 'error' in h ? h.error : null
}

export function useUpdateGolfer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (patch: GolferPatch) => {
      const { data, error, response } = await api.PATCH('/golfers/me', { body: patch })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })
}

export function golferErrorMessage(err: unknown) {
  if (err instanceof ApiError) {
    if (err.code === 'validation_failed') {
      const fields = Array.isArray(err.details)
        ? err.details
            .map((d) => (typeof d === 'object' && d && 'field' in d ? String(d.field) : null))
            .filter(Boolean)
        : []
      if (fields.includes('homeClubId')) return 'That club can’t be your home club. Pick another.'
      return fields.length ? `Check ${fields.join(', ')} and try again.` : 'Check your details.'
    }
    if (err.status === 404 || err.code === 'club_not_found') {
      return 'That club couldn’t be found. Pick another.'
    }
  }
  return 'Couldn’t save your profile. Check your connection and try again.'
}

/** GET /clubs/{id}, for the home club's name. */
export function useClubName(id: string | null) {
  return useQuery({
    queryKey: ['clubs', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error, response } = await api.GET('/clubs/{id}', {
        params: { path: { id: id! } },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
    select: (club) => club.name,
  })
}

/** GET /clubs?query=, once at least two characters are typed. */
export function useClubSearch(query: string) {
  const q = query.trim()
  return useQuery({
    queryKey: ['clubs', 'search', q],
    enabled: q.length >= 2,
    staleTime: 60_000,
    queryFn: async (): Promise<ClubSummary[]> => {
      const { data, error, response } = await api.GET('/clubs', {
        params: { query: { query: q, limit: 10 } },
      })
      if (error || !data) throw new ApiError(response.status, error)
      return data.items
    },
  })
}
