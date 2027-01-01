import { Ionicons } from '@expo/vector-icons'
import { Link, useRouter, type Href } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native'

import { getAuthErrorMessage } from '@/features/auth/auth.service'
import { useAppTheme } from '@/store/theme-store'
import { useAuthStore } from '@/store/auth-store'
import ThemedButton from '@/components/ui/ThemedButton'
import ThemedText from '@/components/ui/ThemedText'
import ThemedTextInput from '@/components/ui/ThemedTextInput'
import ThemedView from '@/components/ui/ThemedView'

export default function Login() {
  const router = useRouter()
  const theme = useAppTheme()
  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null)
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null)

  const { t } = useTranslation()
  const login = useAuthStore((state) => state.login)
  const isLoading = useAuthStore((state) => state.isLoading)
  const error = useAuthStore((state) => state.error)
  const clearError = useAuthStore((state) => state.clearError)
  const [viewportHeight, setViewportHeight] = useState(0)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isPasswordHidden, setIsPasswordHidden] = useState(true)
  const [validationError, setValidationError] = useState('')

  const handleLogin = async () => {
    if (isLoading) return
    clearError()
    setValidationError('')
    if (!email.trim() || !password) {
      setValidationError('Please enter your email and password.')
      return
    }
    try {
      await login({ email: email.trim(), password })
      if (!useAuthStore.getState().isAuthenticated) {
        throw new Error('Login failed.')
      }
      router.replace('/(main)/dashboard' as Href)
    } catch (loginError) {
      setValidationError(getAuthErrorMessage(loginError))
    }
  }

  return (
    <ThemedView safe style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
        style={styles.keyboardArea}
      >
        <ScrollView
          style={styles.scrollView}
          onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
          contentContainerStyle={[styles.scrollContent, { minHeight: viewportHeight }]}
          keyboardShouldPersistTaps='handled'
          keyboardDismissMode={
            Platform.OS === 'ios' ? 'interactive' : 'on-drag'
          }
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.centeredBlock}>
            <View style={styles.brandingBlock}>
              <ThemedText title style={styles.brand} translate={false}>Unifix</ThemedText>
            </View>

            <View style={styles.formContent}>
              <Pressable
                onPress={() => emailInputRef.current?.focus()}
                style={styles.inputContainer}
              >
                <ThemedTextInput
                  ref={emailInputRef}
                  value={email}
                  onChangeText={(value) => { setEmail(value); clearError(); setValidationError('') }}
                  editable={!isLoading}
                  placeholder='Email'
                  autoCapitalize='none'
                  autoCorrect={false}
                  keyboardType='email-address'
                  autoComplete='email'
                  textContentType='emailAddress'
                  returnKeyType='next'
                  blurOnSubmit={false}
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  style={styles.input}
                />
              </Pressable>

              <View style={styles.passwordContainer}>
                <ThemedTextInput
                  ref={passwordInputRef}
                  value={password}
                  onChangeText={(value) => { setPassword(value); clearError(); setValidationError('') }}
                  editable={!isLoading}
                  placeholder='Password'
                  secureTextEntry={isPasswordHidden}
                  autoCapitalize='none'
                  autoCorrect={false}
                  autoComplete='current-password'
                  textContentType='password'
                  returnKeyType='done'
                  onSubmitEditing={handleLogin}
                  style={styles.passwordInput}
                />
                <Pressable
                  onPress={() => setIsPasswordHidden((hidden) => !hidden)}
                  accessibilityRole='button'
                  accessibilityLabel={
                    t(isPasswordHidden ? 'Show password' : 'Hide password')
                  }
                  hitSlop={10}
                  style={styles.passwordToggle}
                >
                  <Ionicons
                    name={isPasswordHidden ? 'eye-outline' : 'eye-off-outline'}
                    size={23}
                    color={theme.text}
                  />
                </Pressable>
              </View>

              {validationError || error ? (
                <ThemedText
                  accessibilityLiveRegion='polite'
                  style={[styles.error, { color: theme.danger }]}
                >
                  {validationError || error}
                </ThemedText>
              ) : null}

              <Link
                href={'/(auth)/forgot-password' as Href}
                style={styles.forgotPasswordLink}
              >
                <ThemedText style={styles.forgotPasswordText}>
                  Forgot password?
                </ThemedText>
              </Link>

              <ThemedButton
                onPress={handleLogin}
                accessibilityRole='button'
                accessibilityLabel='Log in'
                disabled={isLoading}
                style={styles.loginButton}
              >
                <ThemedText style={styles.buttonText}>
                  {isLoading ? 'Logging in...' : 'Login'}
                </ThemedText>
              </ThemedButton>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  keyboardArea: {
    flex: 1,
  },
  scrollView: { flex: 1 },
  centeredBlock: { width: '100%', alignSelf: 'center' },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 32,
  },
  brandingBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 34,
    paddingHorizontal: 20,
  },
  brand: { fontSize: 40, fontWeight: '800' },
  error: { width: '80%', marginBottom: 12, fontSize: 14, fontWeight: '600' },
  formContent: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 0,
    paddingBottom: 0,
  },
  inputContainer: {
    width: '80%',
    marginBottom: 14,
    zIndex: 2,
    elevation: 2,
  },
  input: {
    width: '100%',
  },
  passwordContainer: {
    width: '80%',
    position: 'relative',
    marginBottom: 14,
  },
  passwordInput: {
    width: '100%',
    paddingRight: 54,
  },
  passwordToggle: {
    position: 'absolute',
    right: 16,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forgotPasswordLink: {
    alignSelf: 'flex-end',
    width: '80%',
    marginTop: 1,
    marginRight: '10%',
    marginBottom: 12,
  },
  forgotPasswordText: {
    textAlign: 'right',
    fontWeight: '600',
  },
  loginButton: {
    width: '80%',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
})
