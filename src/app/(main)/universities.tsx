import { Ionicons } from '@expo/vector-icons'
import { useQuery, useQueryClient, useIsFetching } from '@tanstack/react-query'
import { Redirect, type Href } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native'
import { useAuthStore } from '@/store/auth-store'
import { useAppTheme } from '@/store/theme-store'
import { canAccessAdmin, universityAdminId } from '@/features/admin/access'
import { getAuthErrorMessage } from '@/features/auth/auth.service'
import {
  checkOrganizationDeletion, createOrganization, deleteOrganization, updateOrganization,
  type Organization, type NamedRecord, type OrganizationKind,
} from '@/features/admin/admin.service'
import { adminQueries, cacheOrganization, removeCachedOrganization, refreshAdmin, scopedLeaders } from '@/features/admin/admin.cache'
import ThemedText from '@/components/ui/ThemedText'
import ThemedTextInput from '@/components/ui/ThemedTextInput'
import ThemedView from '@/components/ui/ThemedView'
import { ActionButton, AdminModal, ChoiceField, Loading, Notice } from '@/components/admin/AdminUI'

type HierarchyRecord = Organization & { admin?: NamedRecord | null }
const labels = {
  university: { plural: 'Universities', create: 'Create university', edit: 'Edit university', name: 'University name', search: 'Search universities', empty: 'No universities found.', delete: 'Delete university' },
  faculty: { plural: 'Faculties', create: 'Create faculty', edit: 'Edit faculty', name: 'Faculty name', search: 'Search faculties', empty: 'No faculties found.', delete: 'Delete faculty' },
  department: { plural: 'Departments', create: 'Create department', edit: 'Edit department', name: 'Department name', search: 'Search departments', empty: 'No departments found.', delete: 'Delete department' },
} as const

function OrganizationEditor({ kind, item, parent, onClose }: {
  kind: OrganizationKind; item: HierarchyRecord | null; parent: NamedRecord | null; onClose: () => void
}) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [name, setName] = useState(item?.name ?? '')
  const [active, setActive] = useState(item?.is_active ? 'Active' : 'Inactive')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit() {
    if (busy) return
    if (!name.trim()) { setError('Enter a name.'); return }
    if (name.trim().length > 255) { setError('Name must be 255 characters or fewer.'); return }
    setBusy(true); setError('')
    try {
      const saved = item ? await updateOrganization(kind, item.id, name.trim(), active === 'Active')
        : await createOrganization(kind, name.trim(), parent?.id)
      await cacheOrganization(client, kind, saved)
      onClose()
    } catch (err) { setError(getAuthErrorMessage(err)) }
    finally { setBusy(false) }
  }

  async function remove() {
    if (!item || busy) return
    setBusy(true); setError('')
    try {
      // Recheck after confirmation; only independent records can be removed for now.
      await checkOrganizationDeletion(kind, item)
      await deleteOrganization(kind, item.id)
      await removeCachedOrganization(client, kind, item.id)
      onClose()
    } catch (err) { setError(getAuthErrorMessage(err)) }
    finally { setBusy(false) }
  }

  function confirmDelete() {
    if (!item || busy) return
    Alert.alert(t(labels[kind].delete), `${item.name}\n\n${t('Delete this record? Related records will block deletion for now.')}`, [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Confirm'), style: 'destructive', onPress: () => void remove() },
    ])
  }

  return (
    <AdminModal title={item ? labels[kind].edit : labels[kind].create} onClose={onClose} busy={busy}>
      {parent && <View style={{ gap: 3 }}>
        <ThemedText title>{kind === 'faculty' ? 'University' : 'Faculty'}</ThemedText>
        <ThemedText translate={false}>{parent.name}</ThemedText>
      </View>}
      <ThemedText title>{labels[kind].name}</ThemedText>
      <ThemedTextInput value={name} onChangeText={setName} editable={!busy} placeholder={labels[kind].name} maxLength={255} />
      {item && <ChoiceField label="Status" value={active} options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]} disabled={busy} onChange={setActive} />}
      {item && <Leadership kind={kind} item={item} />}
      {error ? <Notice error message={error} /> : null}
      <ActionButton label={busy ? 'Saving...' : 'Save changes'} onPress={() => void submit()} disabled={busy} />
      {item && <ActionButton label={labels[kind].delete} icon="trash-outline" danger onPress={confirmDelete} disabled={busy} />}
    </AdminModal>
  )
}

function Leadership({ kind, item }: { kind: OrganizationKind; item: HierarchyRecord }) {
  const theme = useAppTheme()
  const users = useQuery(adminQueries.users)
  const role = kind === 'university' ? 'University Admin' : kind === 'faculty' ? 'Dean' : 'Head of Department'
  if (!users.data || users.data.some((user) => !Array.isArray(user.scopes))) {
    return <ThemedText style={{ fontSize: 12 }}>Leadership assignment unavailable</ThemedText>
  }
  const leaders = scopedLeaders(users.data, kind, item.id)
  const explicit = item.admin && users.data.find((user) => user.id === item.admin?.id && !!user.is_active)
  const names = leaders.length ? leaders.map((leader) => leader.name).join(', ') : explicit?.name
  if (names) return <View style={styles.leadership}>
    <Ionicons name="checkmark-circle-outline" size={14} color={theme.primary} />
    <ThemedText translate={false} style={{ color: theme.primary, fontSize: 12, flex: 1 }}>{role}: {names}</ThemedText>
  </View>
  return <View style={styles.leadership}>
    <Ionicons name="alert-circle-outline" size={15} color={theme.danger} />
    <ThemedText style={{ color: theme.danger, flex: 1, fontSize: 12 }}>{kind === 'university' ? 'No University Admin assigned' : kind === 'faculty' ? 'No Dean assigned' : 'No Head of Department assigned'}</ThemedText>
  </View>
}

export default function Universities() {
  const user = useAuthStore((state) => state.user)
  const allowed = canAccessAdmin(user)
  if (!allowed) return <Redirect href={'/(main)/dashboard' as Href} />
  return <AcademicHierarchy fixedUniversity={universityAdminId(user)} />
}

function AcademicHierarchy({ fixedUniversity }: { fixedUniversity: number | null }) {
  const theme = useAppTheme()
  const client = useQueryClient()
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [editor, setEditor] = useState<{ kind: OrganizationKind; item: HierarchyRecord | null; parent: NamedRecord | null } | null>(null)
  const universities = useQuery(adminQueries.universities)
  const faculties = useQuery(adminQueries.faculties)
  const departments = useQuery(adminQueries.departments)
  const users = useQuery(adminQueries.users)
  const refreshing = useIsFetching({ queryKey: ['admin'] }) > 0
  const queries = [universities, faculties, departments, users]
  const term = search.trim().toLowerCase()
  const matches = (name: string) => name.toLowerCase().includes(term)
  const facultyList = faculties.data ?? []
  const departmentList = departments.data ?? []
  const filtered = (universities.data ?? []).filter((u) => (fixedUniversity === null || u.id === fixedUniversity) && (matches(u.name) || facultyList.some((f) =>
    f.university?.id === u.id && (matches(f.name) || departmentList.some((d) => d.faculty?.id === f.id && matches(d.name))))))
  function openEditor(kind: OrganizationKind, item: HierarchyRecord | null, parent: NamedRecord | null = null) {
    if (fixedUniversity !== null && kind === 'university') return
    setEditor({ kind, item, parent })
  }
  function menu(kind: OrganizationKind, item: HierarchyRecord, parent: NamedRecord | null = null) {
    Alert.alert(item.name, undefined, [
      { text: t(labels[kind].edit), onPress: () => openEditor(kind, item, parent) },
      { text: t('Cancel'), style: 'cancel' },
    ])
  }
  const more = (kind: OrganizationKind, item: HierarchyRecord, parent: NamedRecord | null = null) =>
    <Pressable accessibilityRole="button" accessibilityLabel={t(labels[kind].edit)} style={styles.more} onPress={() => menu(kind, item, parent)}>
      <Ionicons name="ellipsis-vertical" size={20} color={theme.text} />
    </Pressable>
  const divider = <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.border, marginVertical: 12 }} />
  return (
    <ThemedView style={{ flex: 1 }}>
      <View style={styles.header}>
        <ThemedText title style={styles.title}>{fixedUniversity === null ? 'Universities' : 'Organization'}</ThemedText>
        {fixedUniversity === null && <ActionButton label="Create university" icon="add-outline" onPress={() => openEditor('university', null)} disabled={!universities.data} />}
        <ThemedTextInput value={search} onChangeText={setSearch} placeholder={fixedUniversity === null ? "Search universities, faculties or departments" : "Search faculties or departments"} />
      </View>
      {[universities, faculties, departments].some((q) => q.isPending && !q.isError) && ![universities, faculties, departments].some((q) => q.isError) ? <Loading /> : !universities.data || !faculties.data || !departments.data ? <View style={styles.header}>
        <Notice error message={getAuthErrorMessage(queries.find((q) => q.isError)?.error)} />
        <ActionButton label="Retry" onPress={() => void refreshAdmin(client)} />
      </View> : <FlatList data={filtered} keyExtractor={(u) => String(u.id)}
        refreshing={refreshing} onRefresh={() => void refreshAdmin(client)}
        contentContainerStyle={styles.list} ListEmptyComponent={<Notice message="No universities found." />}
        ListHeaderComponent={queries.some((q) => q.isError) ? <Notice error message="Some data could not be refreshed. Showing cached records." /> : undefined}
        renderItem={({ item: university }) => (
          <View style={[styles.card, { backgroundColor: theme.uiBackground, borderColor: theme.border }]}>
            <View style={styles.row}>
              <Ionicons name="business-outline" size={24} color={theme.primary} />
              <View style={styles.grow}>
                <ThemedText title translate={false} style={styles.name}>{university.name}</ThemedText>
                <ThemedText>{university.is_active ? 'University' : 'Inactive'}</ThemedText>
                <Leadership kind="university" item={university} />
              </View>
              {fixedUniversity === null && more('university', university)}
            </View>
            {facultyList.filter((f) => f.university?.id === university.id && (!term || matches(university.name) || matches(f.name) || departmentList.some((d) => d.faculty?.id === f.id && matches(d.name)))).map((faculty, index) => {
              const open = expanded[faculty.id] ?? (index === 0 || !!term)
              return <View key={faculty.id}>
                {divider}
                <View style={styles.row}>
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} style={[styles.row, styles.grow]} onPress={() => setExpanded((old) => ({ ...old, [faculty.id]: !open }))}>
                    <Ionicons name={open ? 'folder-open-outline' : 'folder-outline'} size={20} color={theme.primary} />
                    <View style={styles.grow}>
                      <ThemedText title translate={false} style={styles.name}>{faculty.name}</ThemedText>
                      {!faculty.is_active && <ThemedText>Inactive</ThemedText>}
                      <Leadership kind="faculty" item={faculty} />
                    </View>
                    <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={17} color={theme.text} />
                  </Pressable>
                  {more('faculty', faculty, university)}
                </View>
                {open && <View style={styles.nested}>
                  {departmentList.filter((d) => d.faculty?.id === faculty.id && (!term || matches(university.name) || matches(faculty.name) || matches(d.name))).map((department) => <View key={department.id} style={styles.row}>
                    <Ionicons name="return-down-forward-outline" size={14} color={theme.text} />
                    <Ionicons name="folder-outline" size={18} color={theme.primary} />
                    <View style={styles.grow}>
                      <ThemedText translate={false}>{department.name}</ThemedText>
                      {!department.is_active && <ThemedText>Inactive</ThemedText>}
                      <Leadership kind="department" item={department} />
                    </View>
                    {more('department', department, faculty)}
                  </View>)}
                  <Pressable accessibilityRole="button" onPress={() => openEditor('department', null, faculty)} style={{ paddingVertical: 10 }}>
                    <ThemedText style={{ color: theme.primary, fontWeight: '600' }}>+ Add department</ThemedText>
                  </Pressable>
                </View>}
              </View>
            })}
            <ActionButton label="+ Add faculty" onPress={() => openEditor('faculty', null, university)} />
          </View>
        )} />}
      {editor && <OrganizationEditor key={editor.kind + ':' + (editor.item?.id ?? 'new')} {...editor} onClose={() => setEditor(null)} />}
    </ThemedView>
  )
}
const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10, gap: 8 },
  title: { fontSize: 26, fontWeight: '800' },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  card: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1, gap: 4 },
  more: { width: 34, height: 44, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700' },
  leadership: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nested: { paddingLeft: 17, paddingTop: 6, gap: 7 },
})
