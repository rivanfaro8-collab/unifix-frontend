import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useAuthStore } from '@/store/auth-store'

export default function LoginScreen() {
  const isDark = useColorScheme() === 'dark'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [validationError, setValidationError] = useState('')

  const login = useAuthStore((state) => state.login)
  const isLoading = useAuthStore((state) => state.isLoading)
  const error = useAuthStore((state) => state.error)
  const clearError = useAuthStore((state) => state.clearError)

  const colors = {
    background: isDark ? '#101827' : '#F5F7FB',
    card: isDark ? '#1B2638' : '#FFFFFF',
    text: isDark ? '#F8FAFC' : '#172033',
    muted: isDark ? '#A0AEC0' : '#64748B',
    border: isDark ? '#344156' : '#E2E8F0',
    primary: '#2563EB',
    input: isDark ? '#141E2E' : '#F8FAFC',
  }

  const handleLogin = async () => {
    setValidationError('')
    clearError()

    if (!email.trim() || !password) {
      setValidationError('Please enter your email and password.')
      return
    }

    try {
      await login({
        email: email.trim(),
        password,
      })

      router.replace('/(main)')
    } catch {
      // Error is displayed using the Zustand store.
    }
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps='handled'
        >
          <View style={styles.container}>
            <View style={styles.brandContainer}>
              <View style={styles.logo}>
                <Ionicons name='construct' size={34} color='#FFFFFF' />
              </View>

              <Text style={[styles.brand, { color: colors.text }]}>UNIFIX</Text>

              <Text style={[styles.subtitle, { color: colors.muted }]}>
                University Maintenance System
              </Text>
            </View>

            <View style={[styles.card, { backgroundColor: colors.card }]}>
              <Text style={[styles.heading, { color: colors.text }]}>
                Welcome back
              </Text>

              <Text style={[styles.description, { color: colors.muted }]}>
                Sign in to access your university workspace.
              </Text>

              <Text style={[styles.label, { color: colors.text }]}>
                Email address
              </Text>

              <View
                style={[
                  styles.inputContainer,
                  {
                    backgroundColor: colors.input,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons name='mail-outline' size={20} color={colors.muted} />

                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  placeholder='Enter your email'
                  placeholderTextColor={colors.muted}
                  value={email}
                  onChangeText={(value) => {
                    setEmail(value)
                    clearError()
                    setValidationError('')
                  }}
                  keyboardType='email-address'
                  autoCapitalize='none'
                  autoCorrect={false}
                  autoComplete='email'
                  editable={!isLoading}
                />
              </View>

              <Text style={[styles.label, { color: colors.text }]}>
                Password
              </Text>

              <View
                style={[
                  styles.inputContainer,
                  {
                    backgroundColor: colors.input,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name='lock-closed-outline'
                  size={20}
                  color={colors.muted}
                />

                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  placeholder='Enter your password'
                  placeholderTextColor={colors.muted}
                  value={password}
                  onChangeText={(value) => {
                    setPassword(value)
                    clearError()
                    setValidationError('')
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize='none'
                  autoComplete='current-password'
                  editable={!isLoading}
                  onSubmitEditing={handleLogin}
                  returnKeyType='go'
                />

                <Pressable
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={10}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={21}
                    color={colors.muted}
                  />
                </Pressable>
              </View>

              {(error || validationError) && (
                <View style={styles.errorContainer}>
                  <Ionicons
                    name='alert-circle-outline'
                    size={18}
                    color='#DC2626'
                  />
                  <Text style={styles.errorText}>
                    {validationError || error}
                  </Text>
                </View>
              )}

              <Pressable
                style={[
                  styles.loginButton,
                  { backgroundColor: colors.primary },
                  isLoading && styles.disabledButton,
                ]}
                onPress={handleLogin}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color='#FFFFFF' />
                ) : (
                  <>
                    <Text style={styles.loginButtonText}>Sign In</Text>
                    <Ionicons name='arrow-forward' size={19} color='#FFFFFF' />
                  </>
                )}
              </Pressable>
            </View>

            <Text style={[styles.footer, { color: colors.muted }]}>
              Unifix · University Maintenance System
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  container: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: 34,
  },
  logo: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },
  brand: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 3,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 6,
  },
  card: {
    borderRadius: 22,
    padding: 24,
    elevation: 3,
    shadowColor: '#000000',
    shadowOpacity: 0.07,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 5 },
  },
  heading: {
    fontSize: 25,
    fontWeight: '700',
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 27,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 9,
  },
  inputContainer: {
    height: 54,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 21,
  },
  input: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
  loginButton: {
    height: 54,
    borderRadius: 12,
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.7,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    flex: 1,
  },
  footer: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 26,
  },
})
