// The signed-in Firebase user, the role the user last chose, and sign-out.
// Wrap the app in <SessionProvider> (inside QueryClientProvider).

import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQueryClient } from '@tanstack/react-query'
import { onAuthStateChanged, signOut as firebaseSignOut, type User } from 'firebase/auth'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { api } from '@/api'
import { auth } from './firebase'
import { unregisterPush } from './push'
import type { AppRole } from './roles'

export const ACTIVE_ROLE_KEY = 'condor.activeRole'

type Session = {
  user: User | null
  /** True until Firebase has restored (or not) the saved session. */
  initializing: boolean
  /** The role picked on Choose role or with the Profile switcher. */
  activeRole: AppRole | null
  setActiveRole: (role: AppRole | null) => Promise<void>
  /**
   * While true, a sign-in form keeps the signed-out screens open after
   * Firebase signs the user in, so it can finish creating the profile (and
   * show errors) before the app moves to the signed-in screens.
   */
  holdingSignIn: boolean
  setHoldingSignIn: (hold: boolean) => void
  signOut: () => Promise<void>
}

const SessionContext = createContext<Session | null>(null)

function parseRole(value: string | null): AppRole | null {
  return value === 'member' || value === 'caddie' ? value : null
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(auth.currentUser)
  const [authReady, setAuthReady] = useState(false)
  const [activeRole, setRoleState] = useState<AppRole | null>(null)
  const [roleReady, setRoleReady] = useState(false)
  const [holdingSignIn, setHoldingSignIn] = useState(false)

  useEffect(
    () =>
      onAuthStateChanged(auth, (next) => {
        setUser(next)
        setAuthReady(true)
      }),
    [],
  )

  useEffect(() => {
    AsyncStorage.getItem(ACTIVE_ROLE_KEY)
      .then((value) => setRoleState(parseRole(value)))
      .catch(() => {})
      .finally(() => setRoleReady(true))
  }, [])

  const setActiveRole = useCallback(async (role: AppRole | null) => {
    setRoleState(role)
    if (role) await AsyncStorage.setItem(ACTIVE_ROLE_KEY, role)
    else await AsyncStorage.removeItem(ACTIVE_ROLE_KEY)
  }, [])

  const signOut = useCallback(async () => {
    // Unregister the push token first: the DELETE needs the ID token.
    await unregisterPush(api)
    await firebaseSignOut(auth)
    queryClient.clear()
    await setActiveRole(null)
  }, [queryClient, setActiveRole])

  const value = useMemo<Session>(
    () => ({
      user,
      initializing: !authReady || !roleReady,
      activeRole,
      setActiveRole,
      holdingSignIn,
      setHoldingSignIn,
      signOut,
    }),
    [user, authReady, roleReady, activeRole, setActiveRole, holdingSignIn, signOut],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): Session {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession must be used inside <SessionProvider>')
  return session
}
