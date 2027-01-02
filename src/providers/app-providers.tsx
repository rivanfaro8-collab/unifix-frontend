import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { useAuthStore } from '@/store/auth-store'
import { canAccessAdmin } from '@/features/admin/access'
import { canSubmitReport } from '@/features/reports/access'
import { preloadReports } from '@/features/reports/report.cache'
import { preloadAdmin } from '@/features/admin/admin.cache'

export function AppProviders({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user)
  const admin = canAccessAdmin(user)
  const reporting = canSubmitReport(user)
  const [queryClient] = useState(() => {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: 30 * 1000, retry: 1, refetchOnWindowFocus: false } },
    })
    client.setQueryDefaults(['admin'], {
      staleTime: Infinity, gcTime: Infinity, retry: 0,
      refetchOnMount: false, retryOnMount: false, refetchOnReconnect: false, refetchOnWindowFocus: false,
    })
    client.setQueryDefaults(['reports'], { staleTime: Infinity, gcTime: Infinity, retry: 0, refetchOnMount: false, retryOnMount: false, refetchOnReconnect: false, refetchOnWindowFocus: false })
    return client
  })
  useEffect(() => {
    if (admin) void preloadAdmin(queryClient)
  }, [queryClient, admin])
  useEffect(() => { if (reporting) void preloadReports(queryClient) }, [queryClient, reporting])
  useEffect(() => () => { void queryClient.cancelQueries(); queryClient.clear() }, [queryClient])
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
