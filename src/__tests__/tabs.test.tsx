// Kept out of src/app: Expo Router treats every file there as a route.
import { renderRouter, screen } from 'expo-router/testing-library'

import CaddieTabs from '@/app/caddie/_layout'
import MemberTabs from '@/app/member/_layout'

jest.mock('@expo/vector-icons/Feather', () => 'Feather')

const Blank = () => null

/** Visible tab labels, in order. Each tab is labelled "<title>, tab, i of n". */
async function visibleTabs() {
  const tabs = await screen.findAllByLabelText(/, tab, \d+ of \d+$/)
  return tabs.map((tab) => String(tab.props.accessibilityLabel).split(', tab,')[0])
}

describe('member tabs', () => {
  it('shows Caddies, My rounds and Profile, and hides Find', async () => {
    await renderRouter(
      {
        'member/_layout': MemberTabs,
        'member/caddies': Blank,
        'member/find': Blank,
        'member/my-rounds': Blank,
        'member/profile': Blank,
      },
      { initialUrl: '/member/caddies' },
    )

    expect(await visibleTabs()).toEqual(['Caddies', 'My rounds', 'Profile'])
  })
})

describe('caddie tabs', () => {
  it('shows Home, Bookings, Standing and Profile, and hides Events', async () => {
    await renderRouter(
      {
        'caddie/_layout': CaddieTabs,
        'caddie/home': Blank,
        'caddie/bookings': Blank,
        'caddie/events': Blank,
        'caddie/standing': Blank,
        'caddie/profile': Blank,
      },
      { initialUrl: '/caddie/home' },
    )

    expect(await visibleTabs()).toEqual(['Home', 'Bookings', 'Standing', 'Profile'])
  })
})
