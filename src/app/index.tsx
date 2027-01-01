import { Redirect, type Href } from 'expo-router'
import SessionGate from '@/components/layout/SessionGate'
import { useAuthStore } from '@/store/auth-store'
export default function Index() {
  const signedIn = useAuthStore((state) => state.isAuthenticated)
  const status = useAuthStore((state) => state.sessionStatus)
  if (status !== 'ready') return <SessionGate />
  return <Redirect href={(signedIn ? '/(main)/dashboard' : '/(auth)/login') as Href} />
}
