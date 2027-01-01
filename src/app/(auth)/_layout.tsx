import { Redirect, Stack, type Href } from 'expo-router'
import { useAppTheme } from '@/store/theme-store'
import { useAuthStore } from '@/store/auth-store'
import SessionGate from '@/components/layout/SessionGate'

export default function AuthLayout() {
  const theme = useAppTheme()
  const status = useAuthStore((state) => state.sessionStatus)
  const signedIn = useAuthStore((state) => state.isAuthenticated)
  if (status !== 'ready') return <SessionGate />
  if (signedIn) return <Redirect href={'/(main)/dashboard' as Href} />
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
}
