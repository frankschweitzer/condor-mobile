// Editing the caddie's own profile (MOB-6, MOB-9): PATCH /caddies/me.

import { useMutation, useQueryClient } from '@tanstack/react-query'

import { api, type components } from '@/api'
import { ApiError } from '@/api/errors'
import { handicapText, parseHandicap } from '@/lib/handicap'

export type Caddie = NonNullable<components['schemas']['Caddie']>

export const MAX_BIO = 2000
export const MAX_YEARS = 80

export const MIN_BIRTH_DATE = '1900-01-01'
export const MIN_AGE = 15

export type CaddieProfileDraft = {
  name: string
  bio: string
  years: string
  /** YYYY-MM-DD, or null when not set. */
  birthDate: string | null
  /** As typed; "+2" is a plus handicap. */
  handicap: string
}

/**
 * The PATCH /caddies/me body. `trainedAt` is never part of it: Condor sets it
 * during verification and the API rejects it here.
 */
export type CaddieProfilePatch = {
  name: string
  bio: string | null
  yearsExperience: number
  birthDate: string | null
  handicap: number | null
}

export function draftFrom(
  caddie: Pick<Caddie, 'name' | 'bio' | 'yearsExperience' | 'birthDate' | 'handicap'>,
): CaddieProfileDraft {
  return {
    name: caddie.name ?? '',
    bio: caddie.bio ?? '',
    years: String(caddie.yearsExperience ?? 0),
    birthDate: caddie.birthDate ?? null,
    handicap: handicapText(caddie.handicap),
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** A calendar day as YYYY-MM-DD. */
function ymd(year: number, month: number, day: number) {
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`
}

/**
 * The latest birth date the API accepts: today 15 years ago (Feb 29 becomes
 * Feb 28). The earlier of the local and UTC day, so the API never disagrees.
 */
export function maxBirthDate(now: Date = new Date()) {
  const back = (y: number, m: number, d: number) => {
    const days = new Date(Date.UTC(y - MIN_AGE, m, 0)).getUTCDate()
    return ymd(y - MIN_AGE, m, Math.min(d, days))
  }
  const local = back(now.getFullYear(), now.getMonth() + 1, now.getDate())
  const utc = back(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate())
  return local < utc ? local : utc
}

/** YYYY-MM-DD to a local Date at noon, for the date picker. */
export function birthDateToPicker(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y!, m! - 1, d!, 12)
}

/** The local calendar day the picker returned, as YYYY-MM-DD. */
export function birthDateFromPicker(date: Date): string {
  return ymd(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

/** "March 4, 1990" for a YYYY-MM-DD birth date. */
export function formatBirthDate(value: string): string {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Checks the form against the API's rules (name required, bio ≤ 2000,
 * years a whole number 0–80, birth date from 1900 to 15 years ago, handicap
 * -10 to 54 with one decimal). Returns the PATCH body or a message.
 */
export function validateDraft(
  draft: CaddieProfileDraft,
  now: Date = new Date(),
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
  const birthDate = draft.birthDate
  if (birthDate !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate < MIN_BIRTH_DATE) {
      return { ok: false, message: 'Pick a birth date after January 1, 1900.' }
    }
    if (birthDate > maxBirthDate(now)) {
      return { ok: false, message: `Caddies must be at least ${MIN_AGE} years old.` }
    }
  }
  const handicap = parseHandicap(draft.handicap)
  if ('error' in handicap) return { ok: false, message: handicap.error }
  return {
    ok: true,
    patch: {
      name,
      bio: bio || null,
      yearsExperience: Number(yearsText),
      birthDate,
      handicap: handicap.value,
    },
  }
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
