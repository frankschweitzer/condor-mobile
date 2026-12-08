import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'

import { profileErrorMessage, useCreateProfile, useMe } from '@/lib/me'
import { type AppRole, heldRoles, otherRole, ROLE_HOME } from '@/lib/roles'
import { useSession } from '@/lib/session'
import { validateProfile } from '@/lib/validate'
import { BrandScreen } from './brand-screen'
import { Field, FormError, OutlineButton, TextAction, type TextInputRef } from './controls'

const COPY = {
  member: { eyebrow: 'MEMBER PROFILE', title: 'Join as a member' },
  caddie: { eyebrow: 'CADDIE PROFILE', title: 'Join as a caddie' },
} as const

/**
 * Creates the role's profile for a signed-in user who doesn't have it yet:
 * after signing in with an account that has no profile for the chosen role,
 * or when adding the other profile from Profile.
 */
export function ProfileForm({ role }: { role: AppRole }) {
  const router = useRouter()
  const { setActiveRole, signOut } = useSession()
  const me = useMe()
  const createProfile = useCreateProfile()

  const [name, setName] = useState('')
  const [zipcode, setZipcode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const zipRef = useRef<TextInputRef>(null)

  const other = otherRole(role)
  const holdsOther = me.data ? heldRoles(me.data).includes(other) : false

  async function submit() {
    const values = { name: name.trim(), zipcode: zipcode.trim() }
    const problem = validateProfile(role, values)
    setError(problem)
    if (problem) return
    try {
      await createProfile.mutateAsync(
        role === 'member' ? { role, profile: values } : { role, profile: { name: values.name } },
      )
      await setActiveRole(role)
      router.replace(ROLE_HOME[role])
    } catch (err) {
      setError(profileErrorMessage(err))
    }
  }

  async function cancel() {
    if (router.canGoBack()) {
      router.back()
    } else if (holdsOther) {
      await setActiveRole(other)
      router.replace(ROLE_HOME[other])
    } else {
      await signOut()
    }
  }

  const busy = createProfile.isPending
  const copy = COPY[role]

  return (
    <BrandScreen eyebrow={copy.eyebrow} title={copy.title}>
      <Field
        label={role === 'member' ? 'Name as the club knows you' : 'Name'}
        value={name}
        onChangeText={setName}
        placeholder={role === 'member' ? 'Mr. Ashby' : 'James Calloway'}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
        returnKeyType={role === 'member' ? 'next' : 'go'}
        onSubmitEditing={() => (role === 'member' ? zipRef.current?.focus() : submit())}
        editable={!busy}
      />
      {role === 'member' ? (
        <Field
          ref={zipRef}
          label="ZIP code"
          value={zipcode}
          onChangeText={setZipcode}
          placeholder="20817"
          autoComplete="postal-code"
          textContentType="postalCode"
          keyboardType="number-pad"
          maxLength={10}
          returnKeyType="go"
          onSubmitEditing={submit}
          editable={!busy}
        />
      ) : null}
      <FormError message={error} />
      <OutlineButton label="Continue" onPress={submit} busy={busy} />
      <TextAction
        label={router.canGoBack() || holdsOther ? 'Cancel' : 'Sign out'}
        onPress={cancel}
      />
    </BrandScreen>
  )
}
