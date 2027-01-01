import 'react-native-gesture-handler'
import '@/i18n'
import { loadSavedLanguage } from '@/i18n'
import { useAppTheme, useThemeStore } from '@/store/theme-store'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { useAuthStore } from '@/store/auth-store'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as SystemUI from 'expo-system-ui'

export default function RootLayout() {
  const theme = useAppTheme()
  const mode = useThemeStore((state) => state.themeMode)
  const restoreSession = useAuthStore((state) => state.restoreSession)
  useEffect(() => { void loadSavedLanguage(); void restoreSession() }, [restoreSession])
  useEffect(() => { void SystemUI.setBackgroundColorAsync(theme.background).catch(() => {}) }, [theme.background])
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} animated />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
    </GestureHandlerRootView>
  )
}
