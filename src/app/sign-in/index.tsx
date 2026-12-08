import { useRouter } from 'expo-router'

import { ChooseRole } from '@/components/auth/choose-role'

/** Figma Sign-in / Choose role (15:2). */
export default function ChooseRoleScreen() {
  const router = useRouter()
  return (
    <ChooseRole
      onMember={() => router.push('/sign-in/member')}
      onCaddie={() => router.push('/sign-in/caddie')}
    />
  )
}
