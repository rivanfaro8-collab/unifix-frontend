import { ActivityIndicator, Alert, StyleSheet } from 'react-native'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/auth-store'
import { useAppTheme } from '@/store/theme-store'
import ThemedView from '@/components/ui/ThemedView'
import ThemedText from '@/components/ui/ThemedText'
import ThemedButton from '@/components/ui/ThemedButton'

export default function SessionGate() {
  const theme = useAppTheme()
  const { t } = useTranslation()
  const status = useAuthStore((state) => state.sessionStatus)
  const error = useAuthStore((state) => state.sessionError)
  const restore = useAuthStore((state) => state.restoreSession)
  const logout = useAuthStore((state) => state.logout)
  const [busy, setBusy] = useState(false)

  async function signOut() {
    if (busy) return
    setBusy(true)
    try { await logout() }
    catch { Alert.alert(t('Logout failed')) }
    finally { setBusy(false) }
  }
  return (
    <ThemedView safe style={styles.screen}>
      {status === 'checking' ? (
        <>
          <ActivityIndicator size='large' color={theme.primary} />
          <ThemedText style={styles.message}>Restoring your session...</ThemedText>
        </>
      ) : (
        <>
          <ThemedText title style={styles.message}>{error || 'Could not restore your session.'}</ThemedText>
          <ThemedButton disabled={busy} onPress={() => void restore()} style={styles.button}>
            <ThemedText style={styles.white}>Retry</ThemedText>
          </ThemedButton>
          <ThemedButton disabled={busy} onPress={() => void signOut()} style={[styles.button, { backgroundColor: theme.danger }]}>
            <ThemedText style={styles.white}>Logout</ThemedText>
          </ThemedButton>
        </>
      )}
    </ThemedView>
  )
}
const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  message: { textAlign: 'center', fontSize: 16, marginVertical: 8 },
  button: { width: '80%', alignItems: 'center' },
  white: { color: '#FFFFFF', fontWeight: '700' },
})
