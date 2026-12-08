import Feather from '@expo/vector-icons/Feather'
import type { ComponentProps } from 'react'
import type { ColorValue } from 'react-native'

import { colors, fonts } from '@/theme'

type FeatherName = ComponentProps<typeof Feather>['name']

/** Tab bar look from the Figma mobile frames: cream bar, green active tab. */
export const tabScreenOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.brand,
  tabBarInactiveTintColor: colors.mutedForeground,
  tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.border },
  tabBarLabelStyle: { fontFamily: fonts.sansMedium, fontSize: 12 },
  sceneStyle: { backgroundColor: colors.background },
}

export function tabIcon(name: FeatherName) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    // The tint colors above are strings; ColorValue also allows numbers.
    const tint = typeof color === 'string' ? color : colors.mutedForeground
    return <Feather name={name} color={tint} size={size - 2} />
  }
  return TabIcon
}
