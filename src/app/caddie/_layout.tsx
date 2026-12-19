import { Tabs } from 'expo-router'

import { tabIcon, tabScreenOptions } from '@/components/tab-bar'

/**
 * Caddie tabs. Events (LATER-1) is hidden for the MVP. Availability and Apply
 * (MOB-4) open from Home and keep the tab bar, with no tab of their own.
 */
export default function CaddieTabs() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen
        name="bookings"
        options={{ title: 'Bookings', tabBarIcon: tabIcon('calendar') }}
      />
      <Tabs.Screen name="events" options={{ href: null }} />
      <Tabs.Screen name="availability" options={{ href: null }} />
      <Tabs.Screen name="apply" options={{ href: null }} />
      <Tabs.Screen name="standing" options={{ title: 'Standing', tabBarIcon: tabIcon('star') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('user') }} />
    </Tabs>
  )
}
