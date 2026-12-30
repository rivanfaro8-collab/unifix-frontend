import { Stack } from 'expo-router'
import { useAppTheme } from '@/store/theme-store'

export default function AuthLayout() {
  const theme = useAppTheme()
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
}
