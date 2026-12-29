import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useAuthStore } from '@/store/auth-store'

export default function DashboardScreen() {
  const isDark = useColorScheme() === 'dark'

  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)

  const [loading, setLoading] = useState(false)

  const background = isDark ? '#101827' : '#F5F7FB'
  const card = isDark ? '#1B2638' : '#FFFFFF'
  const text = isDark ? '#F8FAFC' : '#172033'
  const muted = isDark ? '#A0AEC0' : '#64748B'

  const handleLogout = async () => {
    setLoading(true)

    try {
      await logout()
    } catch {
      // Local authentication state is cleared by the Zustand store.
    } finally {
      router.replace('/(auth)/login')
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.content}>
        <View style={styles.icon}>
          <Ionicons name='checkmark-circle' size={46} color='#16A34A' />
        </View>

        <Text style={[styles.title, { color: text }]}>Login successful!</Text>

        <Text style={[styles.subtitle, { color: muted }]}>
          Welcome to Unifix.
        </Text>

        <View style={[styles.card, { backgroundColor: card }]}>
          <Text style={[styles.label, { color: muted }]}>SIGNED IN AS</Text>

          <Text style={[styles.name, { color: text }]}>
            {user?.name || 'Unknown user'}
          </Text>

          <Text style={[styles.email, { color: muted }]}>
            {user?.email || 'No email available'}
          </Text>

          <View style={styles.divider} />

          <Text style={[styles.label, { color: muted }]}>USER TYPE</Text>

          <Text style={[styles.role, { color: text }]}>
            {user?.type || 'Unknown'}
          </Text>

          <Text style={[styles.label, { color: muted, marginTop: 20 }]}>
            ROLES
          </Text>

          {user?.roles?.length ? (
            user.roles.map((role) => (
              <Text key={role.id} style={[styles.role, { color: text }]}>
                {role.name}
              </Text>
            ))
          ) : (
            <Text style={[styles.email, { color: muted }]}>
              No roles assigned
            </Text>
          )}
        </View>

        <Pressable
          style={[styles.logoutButton, loading && styles.disabledButton]}
          onPress={handleLogout}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color='#FFFFFF' />
          ) : (
            <>
              <Ionicons name='log-out-outline' size={20} color='#FFFFFF' />

              <Text style={styles.logoutText}>Sign Out</Text>
            </>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  content: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    alignItems: 'center',
  },

  icon: {
    marginBottom: 16,
  },

  title: {
    fontSize: 26,
    fontWeight: '800',
  },

  subtitle: {
    fontSize: 15,
    marginTop: 8,
    marginBottom: 30,
  },

  card: {
    width: '100%',
    padding: 22,
    borderRadius: 18,
    elevation: 2,
  },

  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },

  name: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 8,
  },

  email: {
    fontSize: 14,
    marginTop: 5,
  },

  divider: {
    height: 1,
    backgroundColor: '#94A3B8',
    opacity: 0.25,
    marginVertical: 20,
  },

  role: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 7,
  },

  logoutButton: {
    height: 52,
    width: '100%',
    backgroundColor: '#DC2626',
    borderRadius: 12,
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },

  logoutText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  disabledButton: {
    opacity: 0.7,
  },
})
