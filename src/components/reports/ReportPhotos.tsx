import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import * as SecureStore from 'expo-secure-store'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { TOKEN_KEY } from '@/api/client'
import { useAppTheme } from '@/store/theme-store'
import ThemedText from '@/components/ui/ThemedText'
import { photoUrl, type ReportAttachment } from '@/features/reports/report.service'

export function useReportPhotoToken() {
  const [token, setToken] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    SecureStore.getItemAsync(TOKEN_KEY).then(value => { if (active) setToken(value) }).catch(() => {})
    return () => { active = false }
  }, [])
  return token
}

export function ReportPhoto({ uri, attachment, reportId, token, onRemove, disabled }: {
  uri?: string; attachment?: ReportAttachment; reportId?: number; token?: string | null; onRemove?: () => void; disabled?: boolean
}) {
  const theme = useAppTheme()
  const [expanded, setExpanded] = useState(false)
  const [failed, setFailed] = useState(false)
  const image = uri || (attachment && ['image/jpeg', 'image/png', 'image/jpg'].includes(attachment.file_type) && reportId && token)
  const source = uri ? { uri } : attachment && reportId && token ? { uri: photoUrl(reportId, attachment.id), headers: { Authorization: 'Bearer ' + token } } : undefined
  return <View style={[styles.card, { borderColor: theme.border, backgroundColor: theme.uiBackground }, expanded && { width: '100%' }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse photo' : 'Expand photo'} disabled={!image || failed} onPress={() => setExpanded(!expanded)}>
      {image && !failed ? <Image source={source} cachePolicy="none" onError={() => setFailed(true)} contentFit={expanded ? 'contain' : 'cover'}
        style={{ width: '100%', height: expanded ? 300 : 108, borderRadius: 9 }} /> :
        <View style={{ height: 108, padding: 8, alignItems: 'center', justifyContent: 'center', gap: 5 }}>
          <Ionicons name="image-outline" size={25} color={theme.text} />
          <ThemedText translate={false} numberOfLines={3} style={{ fontSize: 12 }}>{failed ? 'Photo unavailable' : attachment?.file_name ?? 'Photo'}</ThemedText>
        </View>}
    </Pressable>
    {onRemove && <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" disabled={disabled} onPress={onRemove}
      style={[styles.remove, { backgroundColor: theme.background }]}><Ionicons name="close-circle" size={24} color={theme.danger} /></Pressable>}
  </View>
}
const styles = StyleSheet.create({
  card: { width: 116, borderRadius: 10, borderWidth: 1, overflow: 'hidden' },
  remove: { position: 'absolute', top: 3, right: 3, borderRadius: 15, padding: 2 },
})
