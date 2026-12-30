import { Redirect, type Href } from 'expo-router'
import { useAuthStore } from '@/store/auth-store'
export default function Index() {
  const signedIn = useAuthStore((state) => state.isAuthenticated)
  return <Redirect href={(signedIn ? '/(main)/dashboard' : '/(auth)/login') as Href} />
}
