import { Tabs } from 'expo-router'

import { tabIcon, tabScreenOptions } from '@/components/tab-bar'

/** Member (golfer) tabs. Find (AI search, LATER-2) is hidden for the MVP. */
export default function MemberTabs() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="caddies" options={{ title: 'Caddies', tabBarIcon: tabIcon('users') }} />
      <Tabs.Screen name="find" options={{ href: null }} />
      <Tabs.Screen
        name="my-rounds"
        options={{ title: 'My rounds', tabBarIcon: tabIcon('calendar') }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('user') }} />
    </Tabs>
  )
}
