import { Link } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { colors, radius, spacing, type } from '@/theme'

/**
 * Temporary entry point until MOB-7 (sign-in and roles) decides where a
 * signed-in user lands. Lets reviewers open either tab layout.
 */
export default function Index() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.body}>
        <Text style={styles.title} accessibilityRole="header">
          Condor
        </Text>
        <Text style={styles.subtitle}>Scaffold preview. Sign-in arrives in MOB-7.</Text>
        <Link href="/member/caddies" asChild>
          <Pressable style={styles.button} accessibilityRole="button">
            <Text style={styles.buttonText}>I’m a member</Text>
          </Pressable>
        </Link>
        <Link href="/caddie/home" asChild>
          <Pressable style={styles.button} accessibilityRole="button">
            <Text style={styles.buttonText}>I’m a caddie</Text>
          </Pressable>
        </Link>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, padding: spacing.xl, justifyContent: 'center', gap: spacing.md },
  title: { ...type.heading, color: colors.foreground, textAlign: 'center' },
  subtitle: { ...type.body, color: colors.mutedForeground, textAlign: 'center' },
  button: {
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.brand,
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  buttonText: { fontFamily: type.body.fontFamily, fontSize: 18, color: colors.brand },
})
