import 'react-native-gesture-handler'
import '@/i18n'
import { loadSavedLanguage } from '@/i18n'
import { AppProviders } from '@/providers/app-providers'
import { useAppTheme, useThemeStore } from '@/store/theme-store'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as SystemUI from 'expo-system-ui'

export default function RootLayout() {
  const theme = useAppTheme()
  const mode = useThemeStore((state) => state.themeMode)
  useEffect(() => { void loadSavedLanguage() }, [])
  useEffect(() => { void SystemUI.setBackgroundColorAsync(theme.background).catch(() => {}) }, [theme.background])
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.background }}>
      <AppProviders>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} animated />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
      </AppProviders>
    </GestureHandlerRootView>
  )
}
