import '@/lib/firebase'

import { QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'

import { PushRegistration } from '@/components/push-registration'
import { createQueryClient } from '@/lib/query-client'
import { SessionProvider, useSession } from '@/lib/session'
import { fontAssets } from '@/theme/fonts'
import { colors } from '@/theme'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient)
  const [fontsLoaded, fontError] = useFonts(fontAssets)
  const fontsReady = fontsLoaded || fontError !== null

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <RootStack fontsReady={fontsReady} />
      </SessionProvider>
    </QueryClientProvider>
  )
}

/**
 * Signed out: only /sign-in. Signed in: everything else, with / routing by
 * GET /me. Stack.Protected redirects when the session changes (sign in,
 * sign out, or an expired session).
 */
function RootStack({ fontsReady }: { fontsReady: boolean }) {
  const { user, initializing, holdingSignIn } = useSession()
  const ready = fontsReady && !initializing
  const signedIn = !!user && !holdingSignIn

  useEffect(() => {
    if (ready) SplashScreen.hideAsync()
  }, [ready])

  if (!ready) return null

  return (
    <>
      <StatusBar style={signedIn ? 'dark' : 'light'} />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="index" />
          <Stack.Screen name="member" />
          <Stack.Screen name="caddie" />
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
      {signedIn ? <PushRegistration /> : null}
    </>
  )
}
