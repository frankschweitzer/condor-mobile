import { useRouter } from 'expo-router'

import { ChooseRole } from '@/components/auth/choose-role'
import { TextAction } from '@/components/auth/controls'
import { useSession } from '@/lib/session'

/** Signed in without a member or caddie profile: pick which to create. */
export default function OnboardingChooseRole() {
  const router = useRouter()
  const { signOut } = useSession()
  return (
    <ChooseRole
      onMember={() => router.push('/onboarding/member')}
      onCaddie={() => router.push('/onboarding/caddie')}
    >
      <TextAction label="Sign out" onPress={signOut} />
    </ChooseRole>
  )
}
