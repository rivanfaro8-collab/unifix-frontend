import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { useAppTheme } from '@/store/theme-store'
import { useAuthStore } from '@/store/auth-store'
import { useTranslation } from 'react-i18next'
import { getUniversityNames } from '@/features/auth/profile'
import ThemedButton from '@/components/ui/ThemedButton'
import ThemedText from '@/components/ui/ThemedText'
import ThemedView from '@/components/ui/ThemedView'
import ChangePasswordModal from './ChangePasswordModal'

type ProfileRowProps = {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  value: string
}

function ProfileRow({ icon, label, value }: ProfileRowProps) {
  const theme = useAppTheme()

  return (
    <View style={[styles.row, { borderBottomColor: theme.border }]}>
      <View style={[styles.iconBox, { backgroundColor: theme.uiBackground }]}>
        <Ionicons name={icon} size={20} color={theme.primary} />
      </View>
      <View style={styles.rowText}>
        <ThemedText style={styles.label}>{label}</ThemedText>
        <ThemedText title translate={false} style={styles.value}>
          {value}
        </ThemedText>
      </View>
    </View>
  )
}

export default function ProfileScreen() {
  const theme = useAppTheme()
  const user = useAuthStore((state) => state.user)
  const [passwordModalVisible, setPasswordModalVisible] = useState(false)

  const { t } = useTranslation()
  const scopes = user?.scopes ?? []
  const university = getUniversityNames(user).join(', ') || t('Not assigned')
  const faculty = [...new Set(scopes.flatMap(({ scope_type, scope }) => {
    const name = scope_type === 'FACULTY' ? scope?.name : scope_type === 'DEPARTMENT' ? scope?.faculty?.name : null
    return name ? [name] : []
  }))].join(', ') || t('Not assigned')
  const department = [...new Set(scopes.flatMap(({ scope_type, scope }) => scope_type === 'DEPARTMENT' && scope?.name ? [scope.name] : []))].join(', ') || t('Not assigned')

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ThemedText title style={styles.title}>
          Profile
        </ThemedText>

        <View
          style={[
            styles.card,
            { backgroundColor: theme.background, borderColor: theme.border },
          ]}
        >
          <ProfileRow icon='person-outline' label='Name' value={user?.name ?? t('Not available')} />
          <ProfileRow icon='mail-outline' label='Email' value={user?.email ?? t('Not available')} />
          <ProfileRow icon='call-outline' label='Phone' value={user?.phone ?? t('Not available')} />

          <ProfileRow icon='person-outline' label='Type' value={user?.type ? t(user.type) : t('Not available')} />

          <ProfileRow icon='business-outline' label='University' value={university} />
          <ProfileRow icon='library-outline' label='Faculty' value={faculty} />
          <ProfileRow icon='layers-outline' label='Department' value={department} />
        </View>

        <ThemedButton
          onPress={() => setPasswordModalVisible(true)}
          accessibilityRole='button'
          accessibilityLabel={t('Change Password')}
          style={styles.passwordButton}
        >
          <Ionicons name='lock-closed-outline' size={21} color='#FFFFFF' />
          <ThemedText style={styles.passwordButtonText}>Change Password</ThemedText>
        </ThemedButton>
      </ScrollView>

      <ChangePasswordModal
        visible={passwordModalVisible}
        onClose={() => setPasswordModalVisible(false)}
      />
    </ThemedView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 18,
  },
  card: {
    borderWidth: 1,
    borderRadius: 22,
    overflow: 'hidden',
  },
  row: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    marginBottom: 3,
  },
  value: {
    fontSize: 16,
    fontWeight: '700',
  },
  passwordButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 20,
  },
  passwordButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
})
