import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as ImagePicker from 'expo-image-picker'
import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useAuthStore } from '@/store/auth-store'
import { useAppTheme } from '@/store/theme-store'
import { getAuthErrorMessage } from '@/features/auth/auth.service'
import { adminQueries } from '@/features/admin/admin.cache'
import { isOtherRoom } from '@/features/admin/admin.service'
import { reportUniversity } from '@/features/reports/access'
import { cacheReport, refreshReports, reportQueries } from '@/features/reports/report.cache'
import { MAX_PHOTOS, saveReport, toPhoto, type Photo, type Report } from '@/features/reports/report.service'
import { ActionButton, AdminModal, ChoiceField, Loading, Notice } from '@/components/admin/AdminUI'
import ThemedText from '@/components/ui/ThemedText'
import ThemedTextInput from '@/components/ui/ThemedTextInput'
import { ReportPhoto, useReportPhotoToken } from './ReportPhotos'

export default function ReportForm({ report, onClose, onSaved }: { report?: Report; onClose: () => void; onSaved: (report: Report) => void }) {
  const university = reportUniversity(useAuthStore(s => s.user))
  const theme = useAppTheme()
  const client = useQueryClient()
  const buildings = useQuery(adminQueries.buildings)
  const floors = useQuery(adminQueries.floors)
  const rooms = useQuery(adminQueries.rooms)
  const categories = useQuery(reportQueries.categories)
  const mine = useQuery(reportQueries.mine)
  const token = useReportPhotoToken()
  const initialFloor = report?.room.floor ?? floors.data?.find(f => f.id === rooms.data?.find(r => r.id === report?.room.id)?.floor?.id)
  const [buildingId, setBuildingId] = useState<number | null>(initialFloor?.building?.id ?? null)
  const [floorId, setFloorId] = useState<number | null>(initialFloor?.id ?? null)
  const [roomId, setRoomId] = useState<number | null>(report?.room.id ?? null)
  const [categoryId, setCategoryId] = useState<number | null>(report?.category.id ?? null)
  const [title, setTitle] = useState(report?.title ?? '')
  const [description, setDescription] = useState(report?.description ?? '')
  const [photos, setPhotos] = useState<Photo[]>([])
  const [removed, setRemoved] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)
  const existing = (report?.attachments ?? []).filter(a => !removed.includes(a.id))
  const remaining = MAX_PHOTOS - existing.length - photos.length
  const ready = !!buildings.data && !!floors.data && !!rooms.data && !!categories.data && !!mine.data
  const availableBuildings = (buildings.data ?? []).filter(b => b.university_id === university?.id).sort((a,b) => a.name.localeCompare(b.name))
  const availableFloors = (floors.data ?? []).filter(f => f.building?.id === buildingId).sort((a,b) => a.name.localeCompare(b.name))
  const availableRooms = (rooms.data ?? []).filter(r => r.floor?.id === floorId && (!!r.is_active || r.id === report?.room.id))
    .sort((a,b) => Number(isOtherRoom(a)) - Number(isOtherRoom(b)) || a.name.localeCompare(b.name))
  const disabled = busy || picking
  const queries = [buildings, floors, rooms, categories, mine]

  async function pick(camera: boolean) {
    if (lock.current || remaining <= 0) return
    lock.current = true; setPicking(true); setError('')
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync()
        if (!permission.granted) throw new Error('Camera permission is required to take a photo.')
      }
      const result = camera ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: false })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsMultipleSelection: true, selectionLimit: remaining })
      if (!result.canceled) {
        const valid: Photo[] = []
        const errors: string[] = []
        for (const asset of result.assets.slice(0, remaining)) {
          try { valid.push(toPhoto(asset)) } catch (e) { errors.push(getAuthErrorMessage(e)) }
        }
        setPhotos(old => [...old, ...valid].slice(0, MAX_PHOTOS - existing.length))
        if (errors.length) setError(errors[0])
        else if (result.assets.length > remaining) setError('You can attach up to five photos.')
      }
    } catch (e) { setError(getAuthErrorMessage(e)) }
    finally { lock.current = false; setPicking(false) }
  }

  async function submit() {
    if (lock.current || !ready) return
    setError('')
    if (!title.trim() || title.trim().length > 255 || !roomId || !categoryId
      || !availableBuildings.some(b => b.id === buildingId) || !availableFloors.some(f => f.id === floorId)
      || !availableRooms.some(r => r.id === roomId) || !categories.data?.some(c => c.id === categoryId)) {
      setError('Complete all required fields.'); return
    }
    if (remaining < 0) { setError('You can attach up to five photos.'); return }
    lock.current = true; setBusy(true)
    try {
      const saved = await saveReport({ title, description, room_id: roomId, category_id: categoryId }, photos, removed, report?.id)
      await cacheReport(client, saved)
      onSaved(saved)
    } catch (e) { setError(getAuthErrorMessage(e)) }
    finally { lock.current = false; setBusy(false) }
  }

  return <AdminModal title={report ? 'Edit report' : 'Submit report'} onClose={onClose} busy={disabled}>
    <View style={[styles.section, { borderColor: theme.border }]}>
      <ThemedText title style={styles.heading}>Location</ThemedText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="business-outline" size={21} color={theme.primary} />
        <ThemedText translate={false} title>{university?.name ?? 'University'}</ThemedText>
      </View>
      {queries.some(q => q.isError) && <><Notice error message="Some report data could not be loaded. Refresh and try again." />
        <ActionButton label="Retry" onPress={() => void refreshReports(client, true)} disabled={disabled} /></>}
      {!ready && !queries.some(q => q.isError) && <Loading />}
      <ChoiceField label="Building" value={buildingId} options={availableBuildings.map(b => ({ label: b.name, value: b.id, translated: false }))}
        disabled={disabled} onChange={id => { setBuildingId(id); setFloorId(null); setRoomId(null) }} />
      <ChoiceField label="Floor" value={floorId} options={availableFloors.map(f => ({ label: f.name, value: f.id, translated: false }))}
        disabled={disabled || !buildingId} onChange={id => { setFloorId(id); setRoomId(null) }} />
      <ChoiceField label="Room" value={roomId} options={availableRooms.map(r => ({ label: isOtherRoom(r) ? 'Others' : r.name, value: r.id, translated: isOtherRoom(r) }))}
        disabled={disabled || !floorId} onChange={setRoomId} />
      {ready && !availableBuildings.length && <Notice message="No buildings are available in your university." />}
      {ready && floorId !== null && !availableRooms.length && <Notice message="No active rooms are available on this floor." />}
    </View>
    <View style={[styles.section, { borderColor: theme.border }]}>
      <ThemedText title style={styles.heading}>Issue details</ThemedText>
      <ChoiceField label="Category" value={categoryId} options={(categories.data ?? []).map(c => ({ label: c.name, value: c.id }))}
        disabled={disabled} onChange={setCategoryId} />
      <ThemedText title>Title</ThemedText>
      <ThemedTextInput value={title} onChangeText={setTitle} placeholder="Briefly describe the issue" maxLength={255} editable={!disabled} />
      <ThemedText title>Description (optional)</ThemedText>
      <ThemedTextInput value={description} onChangeText={setDescription} placeholder="Add more detail about the problem" multiline textAlignVertical="top"
        style={{ minHeight: 110 }} editable={!disabled} />
    </View>
    <View style={[styles.section, { borderColor: theme.border }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <ThemedText title style={styles.heading}>Photos (optional)</ThemedText>
        <ThemedText translate={false}>{existing.length + photos.length}/{MAX_PHOTOS}</ThemedText>
      </View>
      <ThemedText>Up to 5 JPG or PNG photos, 9 MB each.</ThemedText>
      <View style={styles.thumbnails}>
        {existing.map(a => <ReportPhoto key={a.id} reportId={report?.id} attachment={a} token={token} disabled={disabled}
          onRemove={() => setRemoved(ids => [...ids, a.id])} />)}
        {photos.map((p, i) => <ReportPhoto key={p.name} uri={p.uri} disabled={disabled} onRemove={() => setPhotos(old => old.filter((_, idx) => idx !== i))} />)}
      </View>
      <View style={styles.buttons}>
        <View style={{ flex: 1 }}><ActionButton icon="camera-outline" label="Take photo" disabled={disabled || remaining <= 0} onPress={() => void pick(true)} /></View>
        <View style={{ flex: 1 }}><ActionButton icon="images-outline" label="Gallery" disabled={disabled || remaining <= 0} onPress={() => void pick(false)} /></View>
      </View>
      {picking && <Loading />}
    </View>
    {!!error && <Notice error message={error} />}
    <ActionButton label={busy ? 'Uploading report...' : report ? 'Save changes' : 'Submit report'} disabled={disabled || !ready} onPress={() => void submit()} />
  </AdminModal>
}
const styles = StyleSheet.create({
  section: { borderWidth: 1, borderRadius: 15, padding: 14, gap: 10 },
  heading: { fontSize: 18, fontWeight: '800' },
  thumbnails: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  buttons: { flexDirection: 'row', gap: 8 },
})
