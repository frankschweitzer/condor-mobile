import { StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { colors, spacing, type } from '@/theme'

type Props = {
  title: string
  /** The ticket that builds the real screen, e.g. "MOB-1". */
  ticket?: string
}

/** Stand-in for a screen that a later ticket builds. */
export function PlaceholderScreen({ title, ticket }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.body}>
        <Text style={styles.label}>COMING SOON{ticket ? ` · ${ticket}` : ''}</Text>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, padding: spacing.lg, justifyContent: 'center', gap: spacing.sm },
  label: { ...type.label, color: colors.mutedForeground },
  title: { ...type.subheading, color: colors.foreground },
})
