import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { requestPasswordReset } from '@/features/auth/auth.service'
import { useAppTheme } from '@/store/theme-store'
import ThemedView from '@/components/ui/ThemedView'
import ThemedText from '@/components/ui/ThemedText'
import ThemedTextInput from '@/components/ui/ThemedTextInput'
import ThemedButton from '@/components/ui/ThemedButton'
export default function ForgotPassword() {
  const theme = useAppTheme()
  const { t } = useTranslation()
  const [viewportHeight, setViewportHeight] = useState(0)
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  async function submit() {
    if (pending) return
    if (!email.trim()) { setFailed(true); setMessage('Enter your email.'); return }
    setPending(true); setMessage('')
    try {
      await requestPasswordReset(email.trim())
      setFailed(false); setMessage('If an account exists, the server will attempt to send a reset link.')
    } catch (error) {
      setFailed(true); setMessage(error instanceof Error ? error.message : 'Request failed')
    } finally { setPending(false) }
  }
  return (
    <ThemedView safe style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.scrollView}
        onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
        contentContainerStyle={[styles.content, { minHeight: viewportHeight }]}
        keyboardShouldPersistTaps='handled'
        showsVerticalScrollIndicator={false}
      >
        <ThemedText title style={styles.title}>Forgot password?</ThemedText>
        <View style={{ width: '80%' }}>
          <ThemedTextInput value={email} onChangeText={setEmail} placeholder='Email' autoCapitalize='none' autoCorrect={false} keyboardType='email-address' editable={!pending} onSubmitEditing={submit} />
          {message ? <ThemedText style={{ marginTop: 10, color: failed ? theme.danger : theme.title }}>{message}</ThemedText> : null}
          <ThemedButton disabled={pending} onPress={submit} style={{ alignItems: 'center' }}>
            <ThemedText style={styles.button}>{pending ? 'Sending...' : 'Send reset link'}</ThemedText>
          </ThemedButton>
          <ThemedButton onPress={() => router.replace('/(auth)/login')} style={{ backgroundColor: 'transparent', alignItems: 'center' }}>
            <ThemedText title>{t('Back to Login')}</ThemedText>
          </ThemedButton>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  )
}
const styles = StyleSheet.create({
  scrollView: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 32 },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 24 },
  button: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
})
