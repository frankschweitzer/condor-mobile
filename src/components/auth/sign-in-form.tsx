import { useRouter } from 'expo-router'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth'
import { useEffect, useRef, useState } from 'react'

import { authErrorCode, authErrorMessage } from '@/lib/auth-errors'
import { auth } from '@/lib/firebase'
import { profileErrorMessage, useCreateProfile } from '@/lib/me'
import type { AppRole } from '@/lib/roles'
import { useSession } from '@/lib/session'
import { validateSignIn, type SignInMode } from '@/lib/validate'
import { BrandScreen } from './brand-screen'
import { Field, FormError, OutlineButton, TextAction, type TextInputRef } from './controls'

const COPY = {
  member: {
    signIn: { eyebrow: 'MEMBER SIGN-IN', title: 'Welcome back' },
    create: { eyebrow: 'NEW MEMBER', title: 'Welcome' },
  },
  caddie: {
    signIn: { eyebrow: 'CADDIE SIGN-IN', title: 'For the caddies of private clubs' },
    create: { eyebrow: 'NEW CADDIE', title: 'For the caddies of private clubs' },
  },
} as const

/**
 * Email + password sign-in or account creation for one role (Figma 15:16
 * member, 15:39 caddie; the password field is ours). Creating an account
 * also creates the role's profile. The member "Club" field from Figma is
 * left to MOB-1's join-a-club flow.
 */
export function SignInForm({ role }: { role: AppRole }) {
  const router = useRouter()
  const { setActiveRole, setHoldingSignIn } = useSession()
  const createProfile = useCreateProfile()

  const [mode, setMode] = useState<SignInMode>('signIn')
  const [name, setName] = useState('')
  const [zipcode, setZipcode] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const zipRef = useRef<TextInputRef>(null)
  const emailRef = useRef<TextInputRef>(null)
  const passwordRef = useRef<TextInputRef>(null)

  // Leaving the screen lets the app route a signed-in user on.
  useEffect(() => () => setHoldingSignIn(false), [setHoldingSignIn])

  const creating = mode === 'create'
  const copy = COPY[role][mode]

  async function submit() {
    const values = { name: name.trim(), zipcode: zipcode.trim(), email: email.trim(), password }
    const problem = validateSignIn(role, mode, values)
    setError(problem)
    if (problem) return

    setBusy(true)
    // Keep these screens open until the profile exists (or fails).
    setHoldingSignIn(true)
    try {
      if (creating) {
        // A retry after a failed profile save reuses the account just made.
        if (!auth.currentUser) {
          await createUserWithEmailAndPassword(auth, values.email, values.password)
        }
        await createProfile.mutateAsync(
          role === 'member'
            ? { role, profile: { name: values.name, zipcode: values.zipcode } }
            : { role, profile: { name: values.name } },
        )
      } else {
        await signInWithEmailAndPassword(auth, values.email, values.password)
      }
      await setActiveRole(role)
      // The signed-in screens open; the root index routes by GET /me.
      setHoldingSignIn(false)
    } catch (err) {
      setError(authErrorCode(err) ? authErrorMessage(err) : profileErrorMessage(err))
      // Account made but profile not saved: stay here so the user can retry.
      if (!auth.currentUser) setHoldingSignIn(false)
    } finally {
      setBusy(false)
    }
  }

  function switchMode() {
    setError(null)
    setMode(creating ? 'signIn' : 'create')
  }

  function back() {
    if (router.canGoBack()) router.back()
    else router.replace('/sign-in')
  }

  return (
    <BrandScreen eyebrow={copy.eyebrow} title={copy.title}>
      {creating ? (
        <Field
          label={role === 'member' ? 'Name as the club knows you' : 'Name'}
          value={name}
          onChangeText={setName}
          placeholder={role === 'member' ? 'Mr. Ashby' : 'James Calloway'}
          autoComplete="name"
          textContentType="name"
          autoCapitalize="words"
          returnKeyType="next"
          onSubmitEditing={() => (role === 'member' ? zipRef : emailRef).current?.focus()}
          editable={!busy}
        />
      ) : null}
      {creating && role === 'member' ? (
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
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          editable={!busy}
        />
      ) : null}
      <Field
        ref={emailRef}
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder={role === 'member' ? 'r.ashby@example.com' : 'james.calloway@example.com'}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        editable={!busy}
      />
      <Field
        ref={passwordRef}
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={creating ? 'new-password' : 'current-password'}
        textContentType={creating ? 'newPassword' : 'password'}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={submit}
        editable={!busy}
      />
      <FormError message={error} />
      <OutlineButton label={creating ? 'Create account' : 'Sign in'} onPress={submit} busy={busy} />
      <TextAction
        label={creating ? 'Have an account? Sign in' : 'New to Condor? Create an account'}
        onPress={switchMode}
        align="center"
      />
      <TextAction label="Back" onPress={back} />
    </BrandScreen>
  )
}
