import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons'
import { useIsFetching, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { router, type Href } from 'expo-router'
import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useAuthStore } from '@/store/auth-store'
import { universityAdminId } from '@/features/admin/access'
import { useAppTheme } from '@/store/theme-store'
import {
  adminQueries, activeManagers, buildingManagerCoverage, type ManagerAssignmentRead,
  cacheFloorRooms, cacheLocation, removeCachedLocation, refreshAdmin,
} from '@/features/admin/admin.cache'
import {
  adminKeys, createBuilding, createFloor, createRoom, updateBuilding, renameFloor, updateRoom, deleteLocation,
  changeBuildingDepartment, listBuildingDepartments, listFloorRooms, isOtherRoom, otherRoomCode,
  type Building, type Floor, type Room, type LocationKind, type NamedRecord,
} from '@/features/admin/admin.service'
import { getAuthErrorMessage } from '@/features/auth/auth.service'
import ThemedText from '@/components/ui/ThemedText'
import ThemedTextInput from '@/components/ui/ThemedTextInput'
import ThemedView from '@/components/ui/ThemedView'
import { ActionButton, AdminModal, ChoiceField, Loading, Notice } from './AdminUI'

type Editor = { kind: 'building'; item?: Building }
  | { kind: 'floor'; building: Building; item?: Floor }
  | { kind: 'room'; floor: Floor; item?: Room }
const ALL = 0
const UNASSIGNED = -1
const labels = {
  building: { create: 'Create building', edit: 'Edit building', name: 'Building name', delete: 'Delete building' },
  floor: { create: 'Create floor', edit: 'Edit floor', name: 'Floor name', delete: 'Delete floor' },
  room: { create: 'Create room', edit: 'Edit room', name: 'Room name', delete: 'Delete room' },
} as const

function IconButton({ name, label, onPress, disabled }: {
  name: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; disabled?: boolean
}) {
  const theme = useAppTheme()
  const { t } = useTranslation()
  return <Pressable accessibilityRole="button" accessibilityLabel={t(label)} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.iconButton, (pressed || disabled) && { opacity: 0.45 }]}>
    <Ionicons name={name} size={23} color={theme.title} />
  </Pressable>
}

function Tile({ icon, children, onPress, menu, menuLabel, size, dashed = false, disabled = false }: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap; children: ReactNode; onPress: () => void;
  menu?: () => void; menuLabel?: string; size: number; dashed?: boolean; disabled?: boolean
}) {
  const theme = useAppTheme()
  return <View style={[styles.tile, { width: size, borderColor: theme.border, backgroundColor: dashed ? theme.background : theme.uiBackground },
    dashed && { borderStyle: 'dashed' }]}>
    {menu && <View style={styles.tileMenu}><IconButton name="ellipsis-vertical" label={menuLabel ?? 'Edit'} onPress={menu} disabled={disabled} /></View>}
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.tileContent, (pressed || disabled) && { opacity: 0.5 }]}>
      <MaterialCommunityIcons name={icon} color={theme.primary} size={dashed ? 38 : size >= 130 ? 62 : 37} />
      {children}
    </Pressable>
  </View>
}

function LocationEditor({ editor, initialUniversity, onClose, onOutcome, onDeleted }: {
  editor: Editor; initialUniversity: number; onClose: () => void; onOutcome: (message: string) => void; onDeleted: (kind: LocationKind, id: number) => void
}) {
  const theme = useAppTheme()
  const client = useQueryClient()
  const universities = useQuery(adminQueries.universities)
  const item = editor.item
  const [name, setName] = useState(item?.name ?? '')
  const [code, setCode] = useState(editor.kind === 'room' ? editor.item?.code ?? '' : '')
  const fixedUniversity = universityAdminId(useAuthStore((state) => state.user))
  const [selectedUniversity, setUniversity] = useState<number | null>(editor.kind === 'building' ? editor.item?.university_id ?? (initialUniversity > 0 ? initialUniversity : null) : null)
  const university = fixedUniversity ?? selectedUniversity
  const [showLinks, setShowLinks] = useState(false)
  const buildingId = editor.kind === 'building' ? editor.item?.id : undefined
  const links = useQuery({
    queryKey: adminKeys.buildingDepartments(buildingId ?? 0),
    queryFn: ({ signal }) => listBuildingDepartments(buildingId!, signal),
    enabled: showLinks && buildingId !== undefined,
  })
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const kind = editor.kind
  const reserved = kind === 'room' && !!editor.item && isOtherRoom(editor.item)
  function start() {
    if (locked.current) return false
    locked.current = true; setBusy(true); setError('')
    return true
  }
  function stop() { locked.current = false; setBusy(false) }

  async function submit() {
    if (reserved || !start()) return
    try {
      const trimmed = name.trim()
      if (!trimmed) throw new Error('Enter a name.')
      if (kind === 'room' && !code.trim()) throw new Error('Enter a room code.')
      if (kind === 'room' && isOtherRoom({ name: trimmed, code: code.trim() })) throw new Error('Other is reserved for shared spaces.')
      if (kind === 'building') {
        if (university === null || !universities.data?.some((u) => u.id === university)) throw new Error('Select a university.')
        const saved = item ? await updateBuilding(item.id, trimmed, university) : await createBuilding(trimmed, university)
        await cacheLocation(client, kind, saved)
      } else if (editor.kind === 'floor') {
        const saved = item ? await renameFloor(item.id, trimmed) : await createFloor(editor.building, trimmed)
        await cacheLocation(client, kind, saved)
        if (!item) {
          try {
            // The POST response omits the nested room ID. Read only this floor.
            const rooms = await listFloorRooms(saved.id)
            await cacheFloorRooms(client, saved, rooms)
            if (!rooms.some(isOtherRoom)) onOutcome('Floor saved, but Other was not found. Use Add Other to repair.')
          } catch {
            onOutcome('Floor saved. Refresh to load its Other room before making more changes.')
          }
        }
      } else if (editor.kind === 'room') {
        const saved = item ? await updateRoom(item.id, trimmed, code.trim()) : await createRoom(editor.floor, trimmed, code.trim())
        await cacheLocation(client, kind, saved)
      }
      onClose()
    } catch (err) { setError(getAuthErrorMessage(err)) }
    finally { stop() }
  }

  async function unlink(id: number) {
    if (!item || kind !== 'building' || !start()) return
    try {
      await changeBuildingDepartment(item.id, id, false)
      client.setQueryData<NamedRecord[]>(adminKeys.buildingDepartments(item.id), (items) => items?.filter((d) => d.id !== id))
    } catch (err) { setError(getAuthErrorMessage(err)) }
    finally { stop() }
  }
  async function remove() {
    if (!item || reserved || !start()) return
    try {
      await deleteLocation(kind as LocationKind, item.id)
      await removeCachedLocation(client, kind, item.id)
      onClose()
      onDeleted(kind, item.id)
    } catch {
      setError('Deletion failed. Check for linked departments, managers or maintenance records before trying again.')
    } finally { stop(); setConfirmDelete(false) }
  }

  return <AdminModal title={item ? labels[kind].edit : labels[kind].create} onClose={onClose} busy={busy}>
    {editor.kind !== 'building' && <ThemedText title translate={false}>{editor.kind === 'floor' ? editor.building.name : editor.floor.name}</ThemedText>}
    <ThemedText title>{labels[kind].name}</ThemedText>
    <ThemedTextInput value={name} onChangeText={setName} editable={!busy && !reserved} maxLength={255} placeholder={labels[kind].name} />
    {kind === 'room' && <>
      <ThemedText title>Room code</ThemedText>
      <ThemedTextInput value={code} onChangeText={setCode} editable={!busy && !reserved} maxLength={255} placeholder="Room code" autoCapitalize="characters" />
      {reserved && <Notice message="Other is reserved for shared spaces." />}
    </>}
    {kind === 'floor' && !item && <Notice message="An Other room will be created automatically." />}
    {kind === 'building' && <>
      {fixedUniversity !== null ? <View style={{ gap: 4 }}>
        <ThemedText title>University</ThemedText>
        <ThemedText translate={false}>{universities.data?.find((u) => u.id === fixedUniversity)?.name ?? '—'}</ThemedText>
      </View> : <ChoiceField label="University" value={university} onChange={setUniversity}
        options={(universities.data ?? []).map((u) => ({ value: u.id, label: u.name, translated: false }))}
        disabled={busy} />}
      {!!item && <>
        <ActionButton label={showLinks ? 'Hide optional department links' : 'Show optional department links'} onPress={() => setShowLinks((value) => !value)} disabled={busy} />
        {showLinks && (links.isPending ? <Loading /> : links.isError ? <Notice error message={getAuthErrorMessage(links.error)} /> : <>
          <ThemedText title>Assigned departments</ThemedText>
          {!links.data?.length && <Notice message="No department links." />}
          {links.data?.map((d) => <View key={d.id} style={styles.inline}>
            <ThemedText translate={false} style={styles.grow}>{d.name}</ThemedText>
            <IconButton name="close-circle-outline" label="Remove department" onPress={() => void unlink(d.id)} disabled={busy} />
          </View>)}
        </>)}
      </>}
    </>}
    {!!error && <Notice error message={error} />}
    {!reserved && !confirmDelete && <>
      <ActionButton label={busy ? 'Saving...' : 'Save changes'} onPress={() => void submit()} disabled={busy} />
      {item && <ActionButton label={labels[kind].delete} icon="trash-outline" danger onPress={() => setConfirmDelete(true)} disabled={busy} />}
    </>}
    {confirmDelete && <View style={[styles.confirm, { borderColor: theme.danger }]}>
      <ThemedText title>{labels[kind].delete}</ThemedText>
      <Notice message={kind === 'room' ? 'Permanently delete this room?' : 'Permanently delete this location and all its nested floors or rooms? Maintenance records prevent deletion.'} />
      <ActionButton label="Confirm" danger onPress={() => void remove()} disabled={busy} />
      <ActionButton label="Cancel" onPress={() => setConfirmDelete(false)} disabled={busy} />
    </View>}
  </AdminModal>
}

function ManagerCoverage({ building, assignments, usersReady, compact = false }: {
  building: Building; assignments: ManagerAssignmentRead[]; usersReady: boolean; compact?: boolean
}) {
  const theme = useAppTheme()
  const { t } = useTranslation()
  const coverage = buildingManagerCoverage(building, assignments)
  const missing = usersReady && coverage.complete && coverage.names.length === 0
  const pending = !usersReady || !coverage.complete
  const label = coverage.names.length ? coverage.names.join(', ')
    : pending ? t('Manager assignment unavailable') : t('No Manager assigned')
  return <View style={[styles.managerCoverage, !compact && { alignSelf: 'stretch', padding: 12, borderWidth: 1, borderRadius: 12, borderColor: theme.border }]}>
    <Ionicons name={missing ? 'alert-circle-outline' : coverage.names.length ? 'person-outline' : 'information-circle-outline'}
      size={compact ? 15 : 20} color={missing ? theme.danger : theme.text} />
    <View style={{ flexShrink: 1 }}>
      {!compact && coverage.names.length > 0 && <ThemedText title style={{ fontWeight: '700' }}>Assigned managers</ThemedText>}
      <ThemedText translate={false} style={{ color: missing ? theme.danger : theme.text, fontSize: compact ? 12 : 14, textAlign: compact ? 'center' : 'left' }}>
        {label}
      </ThemedText>
    </View>
  </View>
}

export default function BuildingsScreen({ buildingId }: { buildingId?: number }) {
  const theme = useAppTheme()
  const { t } = useTranslation()
  const client = useQueryClient()
  const { width } = useWindowDimensions()
  const buildings = useQuery(adminQueries.buildings)
  const floors = useQuery(adminQueries.floors)
  const rooms = useQuery(adminQueries.rooms)
  const universities = useQuery(adminQueries.universities)
  const users = useQuery(adminQueries.users)
  const managers = activeManagers(users.data ?? [])
  const assignmentQueries = useQueries({ queries: managers.map((manager) => adminQueries.managerBuildings(manager.id)) })
  const assignments: ManagerAssignmentRead[] = managers.map((manager, index) => ({
    manager, buildings: assignmentQueries[index]?.data, failed: assignmentQueries[index]?.isError,
  }))
  const usersReady = users.isSuccess && users.data.every((user) => Array.isArray(user.scopes))
  const queries = [buildings, floors, rooms, universities]
  const refreshing = useIsFetching({ queryKey: ['admin'] }) > 0
  const fixedUniversity = universityAdminId(useAuthStore((state) => state.user))
  const [selectedFilter, setFilter] = useState(ALL)
  const filter = fixedUniversity ?? selectedFilter
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState<Editor | null>(null)
  const [message, setMessage] = useState('')
  const [repairing, setRepairing] = useState<number | null>(null)
  const repairLock = useRef(false)
  const ready = queries.every((query) => query.data !== undefined)
  const building = buildings.data?.find((b) => b.id === buildingId && (fixedUniversity === null || b.university_id === fixedUniversity))
  const availableWidth = Math.min(width, 760) - 32
  const buildingSize = Math.min(230, Math.floor((availableWidth - 12) / 2))
  const roomSize = Math.max(64, Math.min(148, Math.floor((availableWidth - 42) / 3)))
  const filtered = (buildings.data ?? []).filter((b) => {
    return b.name.toLowerCase().includes(search.trim().toLowerCase()) &&
      (filter === ALL || (filter === UNASSIGNED ? b.university_id == null : b.university_id === filter))
  }).sort((a, b) => a.name.localeCompare(b.name))
  const buildingFloors = (floors.data ?? []).filter((f) => f.building?.id === buildingId).sort((a,b) => b.id - a.id)
  const disabled = refreshing || repairing !== null
  const refresh = async () => {
    setMessage('')
    await refreshAdmin(client)
  }
  const edit = (value: Editor) => { setMessage(''); setEditor(value) }

  async function repairOther(floor: Floor) {
    if (repairLock.current || disabled) return
    repairLock.current = true; setRepairing(floor.id); setMessage('')
    try {
      // Verify this one floor before adding anything (including a prior successful POST).
      const current = await listFloorRooms(floor.id)
      if (!current.some(isOtherRoom)) current.push(await createRoom(floor, 'Other', otherRoomCode(floor.building?.id ?? floor.id)))
      await cacheFloorRooms(client, floor, current)
    } catch (err) { setMessage(getAuthErrorMessage(err)) }
    finally { repairLock.current = false; setRepairing(null) }
  }

  return <ThemedView style={{ flex: 1 }}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={theme.primary} colors={[theme.primary]} />}>
      <View style={styles.inline}>
        {buildingId !== undefined && <IconButton name="arrow-back" label="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/(main)/buildings' as Href)} />}
        <ThemedText title translate={buildingId === undefined} style={[styles.title, styles.grow]}>{buildingId === undefined ? 'Buildings' : building?.name ?? t('Building')}</ThemedText>
        <IconButton name="refresh" label="Refresh" disabled={disabled} onPress={() => void refresh()} />
      </View>
      {message !== '' && <Notice message={message} error />}
      {!ready ? queries.some((query) => query.isError) ? <>
        <Notice error message="Unable to load building data. Refresh and try again." />
        <ActionButton label="Retry" onPress={() => void refresh()} />
      </> : <Loading /> : <>
        {queries.some((query) => query.isError) && <Notice error message="Some data could not be refreshed. Showing cached records." />}
        {buildingId === undefined ? <>
          {fixedUniversity === null && <ChoiceField label="University" value={filter} onChange={setFilter}
            options={[{ value: ALL, label: 'All universities' }, { value: UNASSIGNED, label: 'Unassigned' }, ...(universities.data ?? []).map((u) => ({ value: u.id, label: u.name, translated: false }))]} />}
          <ThemedTextInput value={search} onChangeText={setSearch} placeholder="Search buildings" />
          <View style={styles.tiles}>
            {filtered.map((b) => {
              const names = universities.data?.find((u) => u.id === b.university_id)?.name
              return <Tile key={b.id} size={buildingSize} icon="office-building-outline"
                onPress={() => router.push(`/buildings/${b.id}` as Href)}
                menu={() => edit({ kind: 'building', item: b })} menuLabel="Edit building" disabled={disabled}>
                <ThemedText title translate={false} numberOfLines={3} style={styles.tileLabel}>{b.name}</ThemedText>
                <ThemedText translate={!names} numberOfLines={2} style={styles.center}>{names || 'Unassigned'}</ThemedText>
                <ManagerCoverage building={b} assignments={assignments} usersReady={usersReady} compact />
              </Tile>
            })}
            <Tile size={buildingSize} icon="plus" dashed disabled={disabled} onPress={() => edit({ kind: 'building' })}>
              <ThemedText title style={styles.tileLabel}>Add building</ThemedText>
            </Tile>
          </View>
        </> : !building ? <Notice message="Building not found." /> : <>
          <ManagerCoverage building={building} assignments={assignments} usersReady={usersReady} />
          <View style={styles.inline}>
            <ThemedText title style={styles.grow}>Floors</ThemedText>
            <IconButton name="ellipsis-vertical" label="Edit building" onPress={() => edit({ kind: 'building', item: building })} disabled={disabled} />
          </View>
          {buildingFloors.map((floor) => {
            const floorRooms = (rooms.data ?? []).filter((r) => r.floor?.id === floor.id).sort((a,b) => Number(isOtherRoom(a)) - Number(isOtherRoom(b)) || (a.name ?? a.code).localeCompare(b.name ?? b.code))
            return <View key={floor.id} style={[styles.floor, { borderColor: theme.border, backgroundColor: theme.uiBackground }]}>
              <View style={[styles.inline, styles.floorHeader, { borderBottomColor: theme.border }]}>
                <MaterialCommunityIcons name="layers-outline" size={23} color={theme.primary} />
                <ThemedText title translate={false} style={[styles.grow, styles.floorTitle]}>{floor.name}</ThemedText>
                <IconButton name="ellipsis-vertical" label="Edit floor" onPress={() => edit({ kind: 'floor', building, item: floor })} disabled={disabled} />
              </View>
              <View style={styles.tiles}>
                {floorRooms.map((room) => <Tile key={room.id} size={roomSize} icon={isOtherRoom(room) ? 'door-open' : 'door-closed'}
                  onPress={() => edit({ kind: 'room', floor, item: room })} disabled={disabled}>
                  <ThemedText title translate={isOtherRoom(room)} style={styles.tileLabel} numberOfLines={3}>{isOtherRoom(room) ? 'Others' : room.name || room.code}</ThemedText>
                  {!isOtherRoom(room) && room.name !== room.code && <ThemedText translate={false} numberOfLines={1} style={styles.center}>{room.code}</ThemedText>}
                </Tile>)}
                {!floorRooms.some(isOtherRoom) && <Tile size={roomSize} icon="door-open" dashed disabled={disabled}
                  onPress={() => void repairOther(floor)}><ThemedText style={styles.tileLabel}>{repairing === floor.id ? 'Saving...' : 'Add Other'}</ThemedText></Tile>}
                <Tile size={roomSize} icon="plus" dashed disabled={disabled} onPress={() => edit({ kind: 'room', floor })}>
                  <ThemedText title style={styles.tileLabel}>Add room</ThemedText>
                </Tile>
              </View>
            </View>
          })}
          <ActionButton label="Add floor" icon="add-outline" disabled={disabled} onPress={() => edit({ kind: 'floor', building })} />
        </>}
      </>}
    </ScrollView>
    {editor && <LocationEditor key={editor.kind + ':' + (editor.item?.id ?? 'new')} editor={editor} initialUniversity={filter}
      onClose={() => setEditor(null)} onOutcome={setMessage} onDeleted={(kind, id) => {
        if (kind === 'building' && id === buildingId) {
          if (router.canGoBack()) router.back()
          else router.replace('/(main)/buildings' as Href)
        }
      }} />}
  </ThemedView>
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 14, width: '100%', maxWidth: 760, alignSelf: 'center' },
  title: { fontSize: 26, fontWeight: '800' },
  grow: { flex: 1, minWidth: 0 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { borderWidth: 1, borderRadius: 14, overflow: 'hidden', position: 'relative' },
  tileContent: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 20, gap: 5, flex: 1, minHeight: 110 },
  tileMenu: { position: 'absolute', right: 0, top: 0, zIndex: 2 },
  tileLabel: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  center: { textAlign: 'center', fontSize: 11 },
  floor: { borderWidth: 1, padding: 10, borderRadius: 16, gap: 10 },
  floorHeader: { borderBottomWidth: 1, paddingBottom: 4 },
  floorTitle: { fontSize: 18, fontWeight: '800' },
  managerCoverage: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 2, maxWidth: '100%' },
  confirm: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 8 },
})
