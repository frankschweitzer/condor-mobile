import { ScrollView, StyleSheet, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import type { AppRole } from '@/lib/roles'
import { colors, spacing, type } from '@/theme'
import { AccountSection } from './account-section'

/**
 * Profile tab for either role. For now it holds only the account block
 * (role switcher, sign out); the profile details come in later tickets.
 */
export function ProfileScreen({ role }: { role: AppRole }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.title} accessibilityRole="header">
          Profile
        </Text>
        <AccountSection role={role} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { padding: spacing.lg, gap: spacing.lg },
  title: { ...type.subheading, color: colors.foreground },
})
