import { resolveDestination } from './roles'

const golfer = { id: 'g' } as never
const caddie = { id: 'c' } as never

describe('resolveDestination', () => {
  it('sends a user to the tabs of the one profile they hold', () => {
    expect(resolveDestination({ golfer, caddie: null }, null)).toBe('/member/caddies')
    expect(resolveDestination({ golfer: null, caddie }, null)).toBe('/caddie/home')
  })

  it('uses the chosen role when the user holds both', () => {
    expect(resolveDestination({ golfer, caddie }, 'caddie')).toBe('/caddie/home')
    expect(resolveDestination({ golfer, caddie }, 'member')).toBe('/member/caddies')
    expect(resolveDestination({ golfer, caddie }, null)).toBe('/member/caddies')
  })

  it('creates the chosen profile when it is missing', () => {
    expect(resolveDestination({ golfer, caddie: null }, 'caddie')).toBe('/onboarding/caddie')
    expect(resolveDestination({ golfer: null, caddie: null }, 'member')).toBe('/onboarding/member')
  })

  it('asks which profile to create when there is none and no choice', () => {
    expect(resolveDestination({ golfer: null, caddie: null }, null)).toBe('/onboarding')
  })
})
