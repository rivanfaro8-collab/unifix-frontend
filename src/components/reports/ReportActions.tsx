import { Ionicons } from '@expo/vector-icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Alert, Pressable, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/auth-store'
import { useAppTheme } from '@/store/theme-store'
import { getAuthErrorMessage } from '@/features/auth/auth.service'
import { canSubmitReport } from '@/features/reports/access'
import { removeCachedReport, refreshReports, reportQueries } from '@/features/reports/report.cache'
import { canEditReport, deleteReport, type Report } from '@/features/reports/report.service'
import { ActionButton, AdminModal, Loading, Notice } from '@/components/admin/AdminUI'
import ThemedText from '@/components/ui/ThemedText'
import ThemedTextInput from '@/components/ui/ThemedTextInput'
import ReportForm from './ReportForm'
import { ReportPhoto, useReportPhotoToken } from './ReportPhotos'

type Screen = 'list' | 'new' | 'detail' | 'edit' | null

export default function ReportActions() {
  const user = useAuthStore(s => s.user)
  const allowed = canSubmitReport(user)
  const query = useQuery({ ...reportQueries.mine, enabled: allowed })
  const [screen, setScreen] = useState<Screen>(null)
  const [selected, setSelected] = useState<number | null>(null)
  if (!allowed) return null
  const report = query.data?.find(r => r.id === selected)
  return <>
    <View style={styles.buttons}>
      <View style={{ flex: 1 }}><ActionButton icon="add-circle-outline" label="Submit report" onPress={() => setScreen('new')} /></View>
      <View style={{ flex: 1 }}><ActionButton icon="document-text-outline" label="My reports" onPress={() => setScreen('list')} /></View>
    </View>
    {screen === 'list' && <ReportList onClose={() => setScreen(null)} onNew={() => setScreen('new')} onSelect={id => { setSelected(id); setScreen('detail') }} />}
    {screen === 'new' && <ReportForm key="new" onClose={() => setScreen(null)} onSaved={r => { setSelected(r.id); setScreen('detail') }} />}
    {screen === 'edit' && report && <ReportForm key={report.id} report={report} onClose={() => setScreen('detail')} onSaved={r => { setSelected(r.id); setScreen('detail') }} />}
    {screen === 'detail' && report && <ReportDetail report={report} onClose={() => setScreen('list')} onEdit={() => setScreen('edit')} onDeleted={() => setScreen('list')} />}
    {(screen === 'detail' || screen === 'edit') && !report && <ReportList onClose={() => setScreen(null)} onNew={() => setScreen('new')} onSelect={id => { setSelected(id); setScreen('detail') }} />}
  </>
}

function location(report: Report) {
  return [report.room?.floor?.building?.name, report.room?.floor?.name, report.room?.name].filter(Boolean).join(' · ')
}

function Status({ value }: { value: string }) {
  const theme = useAppTheme()
  return <View style={[styles.status, { borderColor: theme.border }]}>
    <Ionicons name={value === 'Completed' ? 'checkmark-circle-outline' : value === 'Rejected' ? 'close-circle-outline' : 'time-outline'} size={16} color={theme.title} />
    <ThemedText title style={{ fontSize: 12 }}>{value}</ThemedText>
  </View>
}

function ReportList({ onClose, onNew, onSelect }: { onClose: () => void; onNew: () => void; onSelect: (id: number) => void }) {
  const theme = useAppTheme()
  const client = useQueryClient()
  const query = useQuery(reportQueries.mine)
  const [search, setSearch] = useState('')
  const term = search.trim().toLowerCase()
  const filtered = (query.data ?? []).filter(r => [r.title, r.category?.name, r.current_status, location(r)].some(value => value?.toLowerCase().includes(term)))
  return <AdminModal title="My reports" onClose={onClose}>
    <ActionButton label="Submit report" icon="add-outline" onPress={onNew} />
    <View style={styles.buttons}>
      <ThemedTextInput value={search} onChangeText={setSearch} placeholder="Search reports" style={{ flex: 1 }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Refresh reports" disabled={query.isFetching} onPress={() => void refreshReports(client)}
        style={[styles.refresh, { borderColor: theme.border }]}><Ionicons name="refresh" size={23} color={theme.title} /></Pressable>
    </View>
    {query.isFetching && <Loading />}
    {query.isError && <Notice error message={getAuthErrorMessage(query.error)} />}
    {query.data && filtered.length === 0 && <Notice message="No reports found." />}
    {filtered.map(r => <Pressable key={r.id} accessibilityRole="button" onPress={() => onSelect(r.id)}
      style={[styles.card, { borderColor: theme.border, backgroundColor: theme.uiBackground }]}>
      <View style={styles.line}>
        <ThemedText title translate={false} style={[styles.grow, styles.heading]}>{r.title}</ThemedText>
        <Status value={r.current_status} />
      </View>
      <ThemedText translate={false}>{location(r)}</ThemedText>
      <View style={styles.line}>
        <Ionicons name="construct-outline" color={theme.primary} size={17} />
        <ThemedText style={styles.grow}>{r.category?.name}</ThemedText>
        {!!r.attachments?.length && <><Ionicons name="images-outline" size={16} color={theme.text} /><ThemedText translate={false}>{r.attachments.length}</ThemedText></>}
      </View>
      <ThemedText translate={false} style={{ fontSize: 12 }}>{new Date(r.created_at).toLocaleString()}</ThemedText>
    </Pressable>)}
  </AdminModal>
}

function ReportDetail({ report, onClose, onEdit, onDeleted }: { report: Report; onClose: () => void; onEdit: () => void; onDeleted: () => void }) {
  const theme = useAppTheme()
  const { t } = useTranslation()
  const me = useAuthStore(s => s.user)
  const client = useQueryClient()
  const query = useQuery(reportQueries.mine)
  const token = useReportPhotoToken()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const lock = useRef(false)
  const editable = canEditReport(report, me?.id)
  async function remove() {
    if (lock.current || !editable) return
    lock.current = true; setBusy(true); setMessage('')
    try {
      await deleteReport(report.id); await removeCachedReport(client, report.id); onDeleted()
    } catch (e) { setMessage(getAuthErrorMessage(e)) }
    finally { lock.current = false; setBusy(false) }
  }
  return <AdminModal title="Report details" onClose={onClose} busy={busy}>
    <View style={styles.line}><ThemedText title translate={false} style={[styles.grow, { fontSize: 24, fontWeight: '800' }]}>{report.title}</ThemedText><Status value={report.current_status} /></View>
    <ThemedText translate={false}>#{report.id} · {new Date(report.created_at).toLocaleString()}</ThemedText>
    <View style={[styles.card, { borderColor: theme.border }]}>
      <ThemedText title>Location</ThemedText><ThemedText translate={false}>{location(report)}</ThemedText>
      <ThemedText title>Category</ThemedText><ThemedText>{report.category?.name}</ThemedText>
      {report.priority && <><ThemedText title>Priority</ThemedText><ThemedText>{report.priority}</ThemedText></>}
      <ThemedText title>Description</ThemedText><ThemedText translate={!report.description}>{report.description || 'No description provided.'}</ThemedText>
    </View>
    <ThemedText title style={styles.heading}>Attachments</ThemedText>
    {report.attachments?.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {report.attachments.map(a => <ReportPhoto key={a.id} attachment={a} reportId={report.id} token={token} />)}
    </View> : <Notice message="No attachments." />}
    {message !== '' && <Notice error message={message} />}
    <ActionButton label="Refresh" icon="refresh" onPress={() => void refreshReports(client)} disabled={busy || query.isFetching} />
    {editable ? <>
      <ActionButton label="Edit report" icon="create-outline" onPress={onEdit} disabled={busy || query.isFetching} />
      <ActionButton label="Delete report" icon="trash-outline" danger disabled={busy || query.isFetching} onPress={() => Alert.alert(t('Delete report'), t('Permanently delete this report?'), [{ text: t('Cancel'), style: 'cancel' }, { text: t('Confirm'), style: 'destructive', onPress: () => void remove() }])} />
    </> : <Notice message="Only submitted reports can be edited or deleted." />}
  </AdminModal>
}
const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1, minWidth: 0 },
  heading: { fontSize: 16, fontWeight: '800' },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 9 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 7, borderWidth: 1, borderRadius: 10 },
  refresh: { borderWidth: 1, padding: 12, borderRadius: 10 },
})
