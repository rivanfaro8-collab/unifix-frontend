import { Ionicons } from '@expo/vector-icons'
import { useQuery, useQueryClient, useIsFetching } from '@tanstack/react-query'
import { router, type Href } from 'expo-router'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useAuthStore } from '@/store/auth-store'
import { useAppTheme } from '@/store/theme-store'
import { adminQueries, refreshAdmin } from '@/features/admin/admin.cache'
import ThemedCard from '@/components/ui/ThemedCard'
import ThemedText from '@/components/ui/ThemedText'
import ThemedView from '@/components/ui/ThemedView'
import { universityAdminId } from '@/features/admin/access'
import ReportActions from '@/components/reports/ReportActions'
import { refreshReports } from '@/features/reports/report.cache'
import { Notice } from './AdminUI'

export default function SuperAdminDashboard() {
  const user = useAuthStore((state) => state.user)
  const fixedUniversity = universityAdminId(user)
  const theme = useAppTheme()
  const client = useQueryClient()
  const users = useQuery(adminQueries.users)
  const universities = useQuery(adminQueries.universities)
  const buildings = useQuery(adminQueries.buildings)
  const faculties = useQuery(adminQueries.faculties)
  const departments = useQuery(adminQueries.departments)
  const adminFetching = useIsFetching({ queryKey: ['admin'] })
  const reportsFetching = useIsFetching({ queryKey: ['reports'] })
  const refreshing = adminFetching + reportsFetching > 0
  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl
        refreshing={refreshing}
        onRefresh={() => void Promise.allSettled([refreshAdmin(client), ...(fixedUniversity !== null ? [refreshReports(client)] : [])])}
        colors={[theme.primary]} tintColor={theme.primary}
      />}>
        <ThemedText title style={styles.title}>Dashboard</ThemedText>
        <ThemedCard style={styles.welcome}>
          <ThemedText title translate={false} style={styles.name}>{user?.name}</ThemedText>
          <ThemedText>{fixedUniversity === null ? 'Super Admin' : 'University Admin'}</ThemedText>
          {fixedUniversity !== null && <ThemedText translate={false}>{universities.data?.find((u) => u.id === fixedUniversity)?.name ?? '—'}</ThemedText>}
        </ThemedCard>
        {fixedUniversity !== null && <ReportActions />}
        <View style={styles.stats}>
          <Stat label="Users" value={users.data?.length} icon="people-outline" onPress={() => router.navigate('/(main)/user-management' as Href)} />
          <Stat label={fixedUniversity === null ? "Universities" : "Faculties"} value={fixedUniversity === null ? universities.data?.length : faculties.data?.length} icon="business-outline" onPress={() => router.navigate('/(main)/universities' as Href)} />
        </View>
        {fixedUniversity !== null && <Stat label="Departments" value={departments.data?.length} icon="folder-outline" onPress={() => router.navigate('/(main)/universities' as Href)} />}
        {(users.isError || universities.isError || buildings.isError || faculties.isError || departments.isError) && <Notice error message="Some dashboard data could not be loaded." />}
        <Stat label="Buildings" value={buildings.data?.length} icon="home-outline" onPress={() => router.navigate('/(main)/buildings' as Href)} />
        <ThemedText title style={styles.section}>Administration</ThemedText>
        <ManagementLink label="Manage users" icon="people-outline" onPress={() => router.navigate('/(main)/user-management' as Href)} />
        <ManagementLink label="Manage buildings" icon="home-outline" onPress={() => router.navigate('/(main)/buildings' as Href)} />
        <ManagementLink label={fixedUniversity === null ? "Manage universities" : "Manage organization"} icon="business-outline" onPress={() => router.navigate('/(main)/universities' as Href)} />
      </ScrollView>
    </ThemedView>
  )
}

function Stat({ label, value, icon, onPress }: { label: string; value?: number; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  const theme = useAppTheme()
  return <Pressable onPress={onPress} accessibilityRole="button" style={[styles.stat, { borderColor: theme.border, backgroundColor: theme.uiBackground }]}>
    <Ionicons name={icon} size={25} color={theme.primary} />
    <ThemedText title style={styles.number} translate={false}>{value ?? '—'}</ThemedText>
    <ThemedText>{label}</ThemedText>
  </Pressable>
}
function ManagementLink({ label, icon, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  const theme = useAppTheme()
  return <Pressable onPress={onPress} accessibilityRole="button" style={[styles.link, { borderColor: theme.border, backgroundColor: theme.uiBackground }]}>
    <Ionicons name={icon} color={theme.primary} size={24} />
    <ThemedText title style={{ flex: 1, fontWeight: '700', fontSize: 16 }}>{label}</ThemedText>
    <Ionicons name="chevron-forward" size={20} color={theme.text} />
  </Pressable>
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 32, gap: 12 },
  title: { fontSize: 26, fontWeight: '800' },
  welcome: { gap: 6, borderRadius: 22 },
  name: { fontSize: 22, fontWeight: '800' },
  stats: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, borderRadius: 18, borderWidth: 1, padding: 16, gap: 6 },
  number: { fontSize: 30, fontWeight: '800' },
  section: { fontSize: 19, fontWeight: '800', marginTop: 6 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, borderWidth: 1 },
})
