// Editing the caddie's own profile (MOB-6): PATCH /caddies/me.

import { useMutation, useQueryClient } from '@tanstack/react-query'

import { api, type components } from '@/api'
import { ApiError } from '@/api/errors'

export type Caddie = NonNullable<components['schemas']['Caddie']>

export const MAX_BIO = 2000
export const MAX_YEARS = 80

export type CaddieProfileDraft = { name: string; bio: string; years: string }
export type CaddieProfilePatch = { name: string; bio: string | null; yearsExperience: number }

export function draftFrom(caddie: Pick<Caddie, 'name' | 'bio' | 'yearsExperience'>) {
  return {
    name: caddie.name ?? '',
    bio: caddie.bio ?? '',
    years: String(caddie.yearsExperience ?? 0),
  }
}

/**
 * Checks the form against the API's rules (name required, bio ≤ 2000,
 * years a whole number 0–80). Returns the PATCH body or a message.
 */
export function validateDraft(
  draft: CaddieProfileDraft,
): { ok: true; patch: CaddieProfilePatch } | { ok: false; message: string } {
  const name = draft.name.trim()
  if (!name) return { ok: false, message: 'Enter your name.' }
  const bio = draft.bio.trim()
  if (bio.length > MAX_BIO)
    return { ok: false, message: `Keep your bio under ${MAX_BIO} characters.` }
  const yearsText = draft.years.trim() || '0'
  if (!/^\d+$/.test(yearsText) || Number(yearsText) > MAX_YEARS) {
    return {
      ok: false,
      message: `Years of experience must be a whole number from 0 to ${MAX_YEARS}.`,
    }
  }
  return { ok: true, patch: { name, bio: bio || null, yearsExperience: Number(yearsText) } }
}

/** Saves the profile, then refetches /me and anything cached about caddies. */
export function useUpdateCaddieProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (patch: CaddieProfilePatch): Promise<Caddie> => {
      const { data, error, response } = await api.PATCH('/caddies/me', { body: patch })
      if (error || !data) throw new ApiError(response.status, error)
      return data
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['me'] }),
        queryClient.invalidateQueries({ queryKey: ['caddies'] }),
      ]),
  })
}
