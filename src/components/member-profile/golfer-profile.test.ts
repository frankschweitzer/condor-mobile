import { handicapText, parseHandicap, validateGolfer } from './golfer-profile'

jest.mock('@/api', () => ({ api: {} }))

describe('parseHandicap', () => {
  it('reads numbers, plus handicaps and empty', () => {
    expect(parseHandicap('12')).toEqual({ value: 12 })
    expect(parseHandicap(' 8.4 ')).toEqual({ value: 8.4 })
    expect(parseHandicap('8,4')).toEqual({ value: 8.4 })
    expect(parseHandicap('+2')).toEqual({ value: -2 })
    expect(parseHandicap('')).toEqual({ value: null })
  })

  it('rejects bad input and out-of-range values', () => {
    expect(parseHandicap('abc')).toHaveProperty('error')
    expect(parseHandicap('8.45')).toHaveProperty('error')
    expect(parseHandicap('55')).toHaveProperty('error')
    expect(parseHandicap('+11')).toHaveProperty('error')
  })
})

describe('handicapText', () => {
  it('shows negative handicaps as plus', () => {
    expect(handicapText(-2)).toBe('+2')
    expect(handicapText(12.4)).toBe('12.4')
    expect(handicapText(null)).toBe('')
  })
})

describe('validateGolfer', () => {
  it('needs a name', () => {
    expect(validateGolfer({ name: ' ', handicap: '' })).toMatch(/name/)
    expect(validateGolfer({ name: 'R', handicap: '3' })).toBeNull()
  })
})
