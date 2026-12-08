import { Image } from 'expo-image'
import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { colors, fonts } from '@/theme'

const logo = require('../../../assets/images/condor-logo.png')

type Props = {
  /** Small caps line above the title, e.g. "MEMBER SIGN-IN". */
  eyebrow?: string
  title: string
  children?: ReactNode
}

/**
 * The green sign-in layout from Figma (Sign-in / Choose role 15:2, Member
 * 15:16, Caddie 15:39): logo, gold rule, eyebrow, serif title, then content.
 */
export function BrandScreen({ eyebrow, title, children }: Props) {
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <Image
            source={logo}
            style={styles.logo}
            accessibilityLabel="Condor"
            accessibilityRole="image"
          />
          <View style={styles.rule} />
          <View style={styles.body}>
            {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            <View style={styles.form}>{children}</View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.brand },
  flex: { flex: 1 },
  content: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32, paddingBottom: 32 },
  logo: { width: 80, height: 80, borderRadius: 16 },
  rule: { width: 48, height: 1, backgroundColor: colors.gold },
  body: { width: '100%', alignItems: 'center', gap: 16, paddingTop: 16 },
  eyebrow: {
    fontFamily: fonts.sans,
    fontSize: 13,
    letterSpacing: 2.34,
    color: colors.background,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 52,
    lineHeight: 55,
    color: colors.background,
    textAlign: 'center',
    width: '100%',
  },
  form: { width: '100%', gap: 14, paddingTop: 24 },
})
