import { Ionicons } from '@expo/vector-icons'
import { useQuery, useQueryClient, useIsFetching } from '@tanstack/react-query'
import { Redirect, type Href } from 'expo-router'
import { useMemo, useState } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/auth-store'
import { useAppTheme } from '@/store/theme-store'
import { getAuthErrorMessage } from '@/features/auth/auth.service'
import { canAccessAdmin, universityAdminId, displayAccountType } from '@/features/admin/access'
import { type ManagedUser } from '@/features/admin/admin.service'
import ThemedText from '@/components/ui/ThemedText'
import ThemedTextInput from '@/components/ui/ThemedTextInput'
import ThemedView from '@/components/ui/ThemedView'
import { ActionButton, AdminModal, ChoiceField, Loading, Notice } from '@/components/admin/AdminUI'
import { adminQueries, refreshAdmin, matchesLocation } from '@/features/admin/admin.cache'
import AccountForm from '@/components/admin/AccountForm'
import AccountDetails from '@/components/admin/AccountDetails'

export default function UserManagement() {
  const theme = useAppTheme()
  const { t } = useTranslation()
  const me = useAuthStore((state) => state.user)
  const allowed = canAccessAdmin(me)
  const fixedUniversity = universityAdminId(me)
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [selected, setSelected] = useState<ManagedUser | null>(null)
  const client = useQueryClient()
  const query = useQuery({ ...adminQueries.users, enabled: allowed })
  const universities = useQuery({ ...adminQueries.universities, enabled: allowed })
  const faculties = useQuery({ ...adminQueries.faculties, enabled: allowed })
  const departments = useQuery({ ...adminQueries.departments, enabled: allowed })
  const refreshing = useIsFetching({ queryKey: ['admin'] }) > 0
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [selectedUniversity, setUniversityId] = useState(0)
  const universityId = fixedUniversity ?? selectedUniversity
  const [facultyId, setFacultyId] = useState(0)
  const [departmentId, setDepartmentId] = useState(0)
  const [status, setStatus] = useState('all')
  const [role, setRole] = useState('all')
  const roles = [...new Set((query.data ?? []).flatMap((user) => user.roles?.map((r) => r.name) ?? []))]
  const roleLabel = (value: string) => (({ ADMIN: 'University Admin', SUPER_ADMIN: 'Super Admin', HEAD_OF_DEPARTMENT: 'Head of Department', USER: 'User', DEAN: 'Dean', MANAGER: 'Manager', TECHNICIAN: 'Technician' } as Record<string, string>)[value] ?? value)
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (query.data ?? []).filter((item) =>
      [item.name, item.email, item.type, displayAccountType(item), item.phone ?? '', t(displayAccountType(item))].some((value) => value.toLowerCase().includes(term))
      && (status === 'all' || !!item.is_active === (status === 'active'))
      && (role === 'all' || item.roles?.some((r) => r.name === role))
      && matchesLocation(item, universityId, facultyId, departmentId, faculties.data ?? [], departments.data ?? []))
  }, [search, query.data, t, status, role, universityId, facultyId, departmentId, faculties.data, departments.data])
  const filterCount = Number(fixedUniversity === null && !!universityId) + Number(!!facultyId) + Number(!!departmentId) + Number(status !== 'all') + Number(role !== 'all')
  const clearFilters = () => { setUniversityId(0); setFacultyId(0); setDepartmentId(0); setStatus('all'); setRole('all') }
  if (!allowed) return <Redirect href={'/(main)/dashboard' as Href} />

  return (
    <ThemedView style={styles.screen}>
      <View style={styles.header}>
        <ThemedText title style={styles.title}>Users</ThemedText>
        <ActionButton label="Create account" icon="add-outline" onPress={() => setCreating(true)} disabled={!query.data} />
        <ThemedTextInput value={search} onChangeText={setSearch} placeholder="Search users" autoCapitalize="none" autoCorrect={false} />
        <Pressable accessibilityRole="button" onPress={() => setFiltersOpen(true)} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 10 }}>
          <Ionicons name="options-outline" size={22} color={theme.primary} />
          <ThemedText title>Filters</ThemedText>{filterCount > 0 && <ThemedText translate={false}>({filterCount})</ThemedText>}
        </Pressable>
        {query.isError && query.data && <Notice error message="Refresh failed. Showing cached records." />}
        {query.data && <ThemedText>{filtered.length} {t('accounts')}</ThemedText>}
      </View>
      {query.isPending ? <Loading /> : query.isError && !query.data ? (
        <View style={styles.header}>
          <Notice error message={getAuthErrorMessage(query.error)} />
          <ActionButton label="Retry" onPress={() => void query.refetch()} />
        </View>
      ) : (
        <FlatList data={filtered} keyExtractor={(item) => String(item.id)} contentContainerStyle={styles.list}
          refreshing={refreshing} onRefresh={() => void refreshAdmin(client)}
          ListEmptyComponent={<Notice message="No users found." />}
          renderItem={({ item }) => (
            <Pressable onPress={() => setSelected(item)} accessibilityRole="button"
              style={[styles.row, { backgroundColor: theme.uiBackground, borderColor: theme.border }]}>
              <View style={[styles.avatar, { borderColor: theme.border }]}>
                <Ionicons name="person-outline" color={theme.primary} size={23} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <ThemedText title translate={false} style={styles.name}>{item.name}</ThemedText>
                <ThemedText translate={false} numberOfLines={1}>{item.email}</ThemedText>
                <ThemedText>{displayAccountType(item)}</ThemedText>
                <ThemedText style={{ color: item.is_active ? theme.primary : theme.danger }}>{item.is_active ? 'Active' : 'Inactive'}</ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.text} />
            </Pressable>
          )} />
      )}
      {filtersOpen && <AdminModal title="Filters" onClose={() => setFiltersOpen(false)}>
        {fixedUniversity === null && <ChoiceField label="University" value={universityId} onChange={(value) => { setUniversityId(value); setFacultyId(0); setDepartmentId(0) }}
          options={[{ value: 0, label: 'All universities' }, ...(universities.data ?? []).map((u) => ({ value: u.id, label: u.name, translated: false }))]} />}
        <ChoiceField label="Faculty" value={facultyId} disabled={!universityId} onChange={(value) => { setFacultyId(value); setDepartmentId(0) }}
          options={[{ value: 0, label: 'All faculties' }, ...(faculties.data ?? []).filter((f) => f.university?.id === universityId).map((f) => ({ value: f.id, label: f.name, translated: false }))]} />
        <ChoiceField label="Department" value={departmentId} disabled={!facultyId} onChange={setDepartmentId}
          options={[{ value: 0, label: 'All departments' }, ...(departments.data ?? []).filter((d) => d.faculty?.id === facultyId).map((d) => ({ value: d.id, label: d.name, translated: false }))]} />
        <ChoiceField label="Status" value={status} onChange={setStatus} options={[{ value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />
        <ChoiceField label="Role" value={role} onChange={setRole} options={[{ value: 'all', label: 'All roles' }, ...roles.map((r) => ({ value: r, label: roleLabel(r) }))]} />
        {(universities.isError || faculties.isError || departments.isError) && <Notice error message="Some location filters are unavailable. Refresh and try again." />}
        <ActionButton label="Clear filters" onPress={clearFilters} />
        <ActionButton label="Apply filters" onPress={() => setFiltersOpen(false)} />
      </AdminModal>}
      {creating && <AccountForm onClose={() => setCreating(false)} />}
      {selected && <AccountDetails key={selected.id} user={selected} onClose={() => setSelected(null)} />}
    </ThemedView>
  )
}
const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10, gap: 8 },
  title: { fontSize: 26, fontWeight: '800' },
  list: { paddingHorizontal: 20, gap: 10, paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, padding: 14 },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700' },
})
