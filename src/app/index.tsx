import { Redirect } from 'expo-router'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useMe } from '@/lib/me'
import { resolveDestination } from '@/lib/roles'
import { useSession } from '@/lib/session'
import { colors, radius, spacing, type } from '@/theme'

/**
 * Signed-in entry point. GET /me says which profiles the user holds; with
 * the role they last chose, that picks the member tabs, the caddie tabs or
 * profile creation (see resolveDestination). Signed-out users never get
 * here: the root layout's guard sends them to /sign-in.
 */
export default function Index() {
  const { activeRole, signOut } = useSession()
  const me = useMe()

  if (me.data) return <Redirect href={resolveDestination(me.data, activeRole)} />

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.body}>
        {me.isError ? (
          <>
            <Text style={styles.title} accessibilityRole="header">
              Can’t load your account
            </Text>
            <Text style={styles.text}>Check your connection and try again.</Text>
            <Pressable
              accessibilityRole="button"
              style={styles.button}
              onPress={() => me.refetch()}
            >
              <Text style={styles.buttonText}>Try again</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={signOut} hitSlop={8}>
              <Text style={styles.text}>Sign out</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator color={colors.brand} accessibilityLabel="Loading" />
        )}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, padding: spacing.xl, justifyContent: 'center', gap: spacing.md },
  title: { ...type.subheading, color: colors.foreground, textAlign: 'center' },
  text: { ...type.body, color: colors.mutedForeground, textAlign: 'center' },
  button: {
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.brand,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  buttonText: { ...type.body, color: colors.brand },
})
