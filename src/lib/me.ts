// GET /me and profile creation, shared through TanStack Query.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/api'
import { ApiError } from '@/api/errors'
import type { Me } from './roles'
import { useSession } from './session'

export const meQueryKey = (uid: string | undefined) => ['me', uid ?? 'signed-out'] as const

export function useMe() {
  const { user } = useSession()
  return useQuery({
    queryKey: meQueryKey(user?.uid),
    enabled: !!user,
    queryFn: async (): Promise<Me> => {
      const { data, error, response } = await api.GET('/me')
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
  })
}

export type GolferInput = { name: string; zipcode: string }
export type CaddieInput = { name: string }

export async function createGolferProfile(input: GolferInput): Promise<void> {
  const { error, response } = await api.POST('/golfers/me', { body: input })
  // 409 golfer_profile_exists: already a golfer, which is what we wanted.
  if (error && response.status !== 409) throw new ApiError(response.status, error)
}

export async function createCaddieProfile(input: CaddieInput): Promise<void> {
  const { error, response } = await api.POST('/caddies/me', { body: input })
  if (error && response.status !== 409) throw new ApiError(response.status, error)
}

/** Creates a profile, then refetches /me so routing sees it. */
export function useCreateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (
      input: { role: 'member'; profile: GolferInput } | { role: 'caddie'; profile: CaddieInput },
    ) =>
      input.role === 'member'
        ? createGolferProfile(input.profile)
        : createCaddieProfile(input.profile),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })
}

/** A message for a failed profile creation, using the API's field errors. */
export function profileErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.code === 'validation_failed') {
    const fields = Array.isArray(err.details)
      ? err.details
          .map((d) => (typeof d === 'object' && d && 'field' in d ? String(d.field) : null))
          .filter(Boolean)
      : []
    return fields.length
      ? `Check ${fields.join(', ')} and try again.`
      : 'Check your details and try again.'
  }
  return 'Couldn’t save your profile. Check your connection and try again.'
}
