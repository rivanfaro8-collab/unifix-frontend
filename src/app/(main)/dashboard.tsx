import { ScrollView, StyleSheet } from 'react-native'
import ThemedText from '@/components/ui/ThemedText'
import ThemedCard from '@/components/ui/ThemedCard'
import ThemedView from '@/components/ui/ThemedView'
import SuperAdminDashboard from '@/components/admin/SuperAdminDashboard'
import ReportActions from '@/components/reports/ReportActions'
import { canAccessAdmin } from '@/features/admin/access'
import { useAuthStore } from '@/store/auth-store'

export default function DashboardScreen() {
  const user = useAuthStore((state) => state.user)
  if (canAccessAdmin(user)) return <SuperAdminDashboard />
  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText title style={styles.title}>Dashboard</ThemedText>
        <ThemedCard style={{ gap: 8, borderRadius: 22 }}>
          <ThemedText title translate={false} style={styles.name}>{user?.name}</ThemedText>
          <ThemedText>Welcome to Unifix.</ThemedText>
        </ThemedCard>
        <ReportActions />
      </ScrollView>
    </ThemedView>
  )
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 32 },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 18 },
  name: { fontSize: 20, fontWeight: '700' },
})
