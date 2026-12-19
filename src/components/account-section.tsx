import { useRouter } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'

import { useMe } from '@/lib/me'
import { type AppRole, heldRoles, otherRole, ROLE_HOME, ROLE_ONBOARDING } from '@/lib/roles'
import { useSession } from '@/lib/session'
import { colors, fonts, radius, spacing, type } from '@/theme'

const ROLE_NAME = { member: 'member', caddie: 'caddie' } as const

/**
 * Account block for both Profile tabs: who is signed in, the role switcher
 * (for people with both profiles) or a way to add the other profile, and
 * Sign out. MOB-2 / MOB-5 build the rest of the Profile screens around it.
 */
export function AccountSection({ role }: { role: AppRole }) {
  const router = useRouter()
  const { user, setActiveRole, signOut } = useSession()
  const me = useMe()
  const [signingOut, setSigningOut] = useState(false)

  const other = otherRole(role)
  const holdsOther = me.data ? heldRoles(me.data).includes(other) : false

  async function switchRole() {
    await setActiveRole(other)
    router.replace(ROLE_HOME[other])
  }

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await signOut()
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.label}>SIGNED IN AS</Text>
      <Text style={styles.email}>{user?.email ?? ''}</Text>

      {me.data ? (
        holdsOther ? (
          <Row label={`Switch to ${ROLE_NAME[other]}`} onPress={switchRole} />
        ) : (
          <Row
            label={other === 'caddie' ? 'Become a caddie' : 'Add a member profile'}
            onPress={() => router.push(ROLE_ONBOARDING[other])}
          />
        )
      ) : null}

      <Row
        label="Sign out"
        onPress={handleSignOut}
        destructive
        busy={signingOut}
        disabled={signingOut}
      />
    </View>
  )
}

type RowProps = {
  label: string
  onPress: () => void
  destructive?: boolean
  busy?: boolean
  disabled?: boolean
}

function Row({ label, onPress, destructive, busy, disabled }: RowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Text style={[styles.rowText, destructive && styles.destructive]}>{label}</Text>
      {busy ? <ActivityIndicator color={colors.mutedForeground} /> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  label: { ...type.label, color: colors.mutedForeground },
  email: { ...type.body, color: colors.foreground, marginBottom: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowText: { fontFamily: fonts.sans, fontSize: 17, color: colors.brand },
  destructive: { color: colors.destructive },
  pressed: { opacity: 0.6 },
})
