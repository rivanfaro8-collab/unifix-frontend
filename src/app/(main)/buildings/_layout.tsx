import { Redirect, Stack } from 'expo-router'
import { canAccessAdmin } from '@/features/admin/access'
import { useAuthStore } from '@/store/auth-store'
import { useAppTheme } from '@/store/theme-store'

export default function BuildingsLayout() {
  const theme = useAppTheme()
  const allowed = canAccessAdmin(useAuthStore((state) => state.user))
  if (!allowed) return <Redirect href="/(main)/dashboard" />
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
}
