// Which tab set a signed-in user sees. Pure, so it is easy to test.

import type { components } from '@/api'

export type AppRole = 'member' | 'caddie'
export type Me = components['schemas']['Me']

export const ROLE_HOME = {
  member: '/member/caddies',
  caddie: '/caddie/home',
} as const

export const ROLE_ONBOARDING = {
  member: '/onboarding/member',
  caddie: '/onboarding/caddie',
} as const

export function heldRoles(me: Pick<Me, 'golfer' | 'caddie'>): AppRole[] {
  const roles: AppRole[] = []
  if (me.golfer) roles.push('member')
  if (me.caddie) roles.push('caddie')
  return roles
}

export function otherRole(role: AppRole): AppRole {
  return role === 'member' ? 'caddie' : 'member'
}

export type Destination =
  (typeof ROLE_HOME)[AppRole] | (typeof ROLE_ONBOARDING)[AppRole] | '/onboarding'

/**
 * Where to send a signed-in user, from GET /me and the role they last chose
 * (on the Choose role screen or with the Profile role switcher).
 *
 * - The chosen role's profile exists: its tabs.
 * - The chosen role's profile is missing: create it (onboarding).
 * - Nothing chosen: the one profile they hold, the member tabs if they hold
 *   both, or Choose role if they hold neither.
 */
export function resolveDestination(
  me: Pick<Me, 'golfer' | 'caddie'>,
  preferred: AppRole | null,
): Destination {
  const held = heldRoles(me)
  if (preferred) {
    return held.includes(preferred) ? ROLE_HOME[preferred] : ROLE_ONBOARDING[preferred]
  }
  const first = held[0]
  return first ? ROLE_HOME[first] : '/onboarding'
}
