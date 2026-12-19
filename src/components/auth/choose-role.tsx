import type { ReactNode } from 'react'

import { BrandScreen } from './brand-screen'
import { OutlineButton } from './controls'

type Props = {
  onMember: () => void
  onCaddie: () => void
  /** Extra actions under the buttons (e.g. Sign out). */
  children?: ReactNode
}

/** "I'm a member" / "I'm a caddie" (Figma Sign-in / Choose role, 15:2). */
export function ChooseRole({ onMember, onCaddie, children }: Props) {
  return (
    <BrandScreen title="You’re not you without your caddie">
      <OutlineButton label="I’m a member" onPress={onMember} tone="gold" />
      <OutlineButton label="I’m a caddie" onPress={onCaddie} tone="light" />
      {children}
    </BrandScreen>
  )
}
