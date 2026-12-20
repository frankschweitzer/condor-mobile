import {
  birthDateFromPicker,
  birthDateToPicker,
  formatBirthDate,
  maxBirthDate,
  validateDraft,
} from './caddie-profile'
import { formatRating, formatReviewMonth, reviewCountLabel, stars } from './caddie-standing'

jest.mock('@/api', () => ({ api: {} }))

describe('standing formatting', () => {
  it('formats the rating to one decimal, or a dash with no reviews', () => {
    expect(formatRating(4.75, 4)).toBe('4.8')
    expect(formatRating(5, 1)).toBe('5.0')
    expect(formatRating(0, 0)).toBe('—')
  })

  it('labels the review count', () => {
    expect(reviewCountLabel(0)).toBe('No reviews yet')
    expect(reviewCountLabel(1)).toBe('From 1 review')
    expect(reviewCountLabel(4)).toBe('From 4 reviews')
  })

  it('shows the review month', () => {
    expect(formatReviewMonth('2026-10-12T15:00:00Z')).toBe('October 2026')
    expect(formatReviewMonth('not a date')).toBe('')
  })

  it('draws five stars', () => {
    expect(stars(5)).toBe('★★★★★')
    expect(stars(3)).toBe('★★★☆☆')
    expect(stars(9)).toBe('★★★★★')
  })
})

describe('validateDraft', () => {
  const ok = { name: ' James ', bio: ' ', years: '', birthDate: null, handicap: '' }
  const now = new Date('2026-12-20T12:00:00Z')

  it('trims, clears a blank bio and defaults years to 0', () => {
    expect(validateDraft(ok, now)).toEqual({
      ok: true,
      patch: { name: 'James', bio: null, yearsExperience: 0, birthDate: null, handicap: null },
    })
  })

  it('never puts trainedAt in the PATCH body', () => {
    const result = validateDraft({ ...ok, birthDate: '1990-03-04', handicap: '8.4' }, now)
    expect(result.ok && Object.keys(result.patch).sort()).toEqual([
      'bio',
      'birthDate',
      'handicap',
      'name',
      'yearsExperience',
    ])
  })

  it('sends the birth date, or null to clear it', () => {
    expect(validateDraft({ ...ok, birthDate: '1990-03-04' }, now)).toMatchObject({
      ok: true,
      patch: { birthDate: '1990-03-04' },
    })
    expect(validateDraft({ ...ok, birthDate: null }, now)).toMatchObject({
      ok: true,
      patch: { birthDate: null },
    })
  })

  it('limits the birth date to 1900-01-01 through 15 years ago', () => {
    expect(validateDraft({ ...ok, birthDate: '1900-01-01' }, now)).toMatchObject({ ok: true })
    expect(validateDraft({ ...ok, birthDate: '1899-12-31' }, now)).toMatchObject({ ok: false })
    expect(validateDraft({ ...ok, birthDate: '2011-12-20' }, now)).toMatchObject({ ok: true })
    expect(validateDraft({ ...ok, birthDate: '2011-12-21' }, now)).toEqual({
      ok: false,
      message: 'Caddies must be at least 15 years old.',
    })
    expect(validateDraft({ ...ok, birthDate: '03/04/1990' }, now)).toMatchObject({ ok: false })
  })

  it('parses the handicap: one decimal, +10 to 54, plus as negative, blank clears', () => {
    const patch = (handicap: string) => {
      const r = validateDraft({ ...ok, handicap }, now)
      return r.ok ? r.patch.handicap : r.message
    }
    expect(patch('12')).toBe(12)
    expect(patch(' 8.4 ')).toBe(8.4)
    expect(patch('+2')).toBe(-2)
    expect(patch('-10')).toBe(-10)
    expect(patch('54')).toBe(54)
    expect(patch('')).toBeNull()
    expect(patch('54.1')).toBe('Handicap must be between +10 and 54.')
    expect(patch('+10.1')).toBe('Handicap must be between +10 and 54.')
    expect(patch('8.45')).toBe('Enter your handicap as a number, like 12 or 8.4.')
    expect(patch('abc')).toBe('Enter your handicap as a number, like 12 or 8.4.')
  })

  it('needs a name', () => {
    expect(validateDraft({ ...ok, name: '  ' }, now)).toMatchObject({ ok: false })
  })

  it('limits years to 0–80 whole numbers', () => {
    expect(validateDraft({ ...ok, years: '81' }, now)).toMatchObject({ ok: false })
    expect(validateDraft({ ...ok, years: '2.5' }, now)).toMatchObject({ ok: false })
    expect(validateDraft({ ...ok, years: '80' }, now)).toMatchObject({ ok: true })
  })

  it('limits the bio to 2000 characters', () => {
    expect(validateDraft({ ...ok, bio: 'x'.repeat(2001) }, now)).toMatchObject({ ok: false })
  })
})

describe('birth date helpers', () => {
  it('is 15 years before today, with Feb 29 as Feb 28', () => {
    expect(maxBirthDate(new Date('2026-12-20T12:00:00Z'))).toBe('2011-12-20')
    expect(maxBirthDate(new Date('2028-02-29T12:00:00Z'))).toBe('2013-02-28')
  })

  it('round-trips through the picker as a local calendar day', () => {
    expect(birthDateFromPicker(birthDateToPicker('1990-03-04'))).toBe('1990-03-04')
    expect(birthDateFromPicker(new Date(1990, 0, 31, 23, 59))).toBe('1990-01-31')
  })

  it('reads as a long date', () => {
    expect(formatBirthDate('1990-03-04')).toBe('March 4, 1990')
  })
})
