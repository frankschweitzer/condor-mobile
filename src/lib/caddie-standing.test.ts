import { validateDraft } from './caddie-profile'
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
  const ok = { name: ' James ', bio: ' ', years: '' }

  it('trims, clears a blank bio and defaults years to 0', () => {
    expect(validateDraft(ok)).toEqual({
      ok: true,
      patch: { name: 'James', bio: null, yearsExperience: 0 },
    })
  })

  it('needs a name', () => {
    expect(validateDraft({ ...ok, name: '  ' })).toMatchObject({ ok: false })
  })

  it('limits years to 0–80 whole numbers', () => {
    expect(validateDraft({ ...ok, years: '81' })).toMatchObject({ ok: false })
    expect(validateDraft({ ...ok, years: '2.5' })).toMatchObject({ ok: false })
    expect(validateDraft({ ...ok, years: '80' })).toMatchObject({ ok: true })
  })

  it('limits the bio to 2000 characters', () => {
    expect(validateDraft({ ...ok, bio: 'x'.repeat(2001) })).toMatchObject({ ok: false })
  })
})
