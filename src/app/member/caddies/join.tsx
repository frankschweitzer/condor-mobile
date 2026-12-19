import { router } from 'expo-router'
import { ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { JoinClub } from '@/components/caddies/join-club'
import { Loading, Message } from '@/components/caddies/ui'
import { BackLink } from '@/components/caddies/back-link'
import { useMyMemberships } from '@/lib/member-caddies'
import { colors, spacing } from '@/theme'

/** Join another club, from the Caddies list. */
export default function JoinClubScreen() {
  const memberships = useMyMemberships()
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BackLink
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/member/caddies'))}
        />
        {memberships.isPending ? (
          <Loading label="Loading your clubs" />
        ) : memberships.isError ? (
          <Message
            tone="error"
            title="Couldn’t load your clubs"
            body="Check your connection and try again."
            action={{ label: 'Try again', onPress: () => memberships.refetch() }}
          />
        ) : (
          <JoinClub memberships={memberships.data} />
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
})
