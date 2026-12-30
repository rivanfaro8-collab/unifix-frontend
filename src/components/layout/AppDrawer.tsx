import { Ionicons } from '@expo/vector-icons'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Pressable, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAppTheme } from '@/store/theme-store'
import { useAuthStore } from '@/store/auth-store'
import { getUniversityNames } from '@/features/auth/profile'
import ThemedText from '@/components/ui/ThemedText'

export default function AppDrawer({ onClose }: { onClose: () => void }) {
  const theme = useAppTheme()
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const queryClient = useQueryClient()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const name = user?.name ?? 'Unifix'
  const universities = getUniversityNames(user)
  const accountType = user?.type
  const initials = name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

  const handleLogout = () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    onClose()
    // Close the drawer before unmounting its navigation tree.
    setTimeout(() => {
      void (async () => {
        try {
          await logout()
          queryClient.clear()
        } catch {
          Alert.alert(t('Logout failed'))
          setIsLoggingOut(false)
        }
      })()
    }, 350)
  }

  return (
    <SafeAreaView style={[styles.drawer, { backgroundColor: theme.background }]}>
      <View style={[styles.universityBlock, { borderBottomColor: theme.border }]}>
        <ThemedText title translate={false} style={styles.universityName} numberOfLines={2}>
          {universities.join(', ') || 'Unifix'}
        </ThemedText>
      </View>
      <View style={[styles.userBlock, { borderBottomColor: theme.border }]}>
        <View style={[styles.avatar, { backgroundColor: theme.uiBackground, borderColor: theme.primary }]}>
          <ThemedText title translate={false} style={styles.avatarText}>{initials}</ThemedText>
        </View>
        <View style={styles.userInfo}>
          <ThemedText title translate={false} style={styles.userName} numberOfLines={1}>{name}</ThemedText>
          <ThemedText translate={false} style={styles.userRole} numberOfLines={2}>{accountType ? t(accountType) : t('Not assigned')}</ThemedText>
        </View>
      </View>
      <View style={styles.content} />
      <View style={styles.footer}>
        <Pressable onPress={handleLogout} disabled={isLoggingOut} accessibilityRole='button' accessibilityLabel={t('Logout')}
          style={({ pressed }) => [styles.logoutButton, { backgroundColor: theme.danger }, (pressed || isLoggingOut) && styles.pressed]}>
          <Ionicons name='log-out-outline' size={22} color='#FFFFFF' />
          <ThemedText style={styles.logoutText}>{isLoggingOut ? 'Logging out...' : 'Logout'}</ThemedText>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  drawer: {
    flex: 1,
  },
  universityBlock: {
    minHeight: 82,
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderBottomWidth: 1,
  },
  universityName: {
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 30,
  },
  userBlock: {
    minHeight: 90,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 22,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 19,
    fontWeight: '800',
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
  },
  userName: {
    fontSize: 22,
    fontWeight: '800',
  },
  userRole: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '600',
  },
  content: { flex: 1 },
  footer: {
    paddingHorizontal: 22,
    paddingBottom: 24,
    paddingTop: 12,
  },
  logoutButton: {
    height: 56,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.68,
  },
})
