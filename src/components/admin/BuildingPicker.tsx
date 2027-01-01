import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useAppTheme } from '@/store/theme-store'
import type { Building } from '@/features/admin/admin.service'
import ThemedText from '@/components/ui/ThemedText'
import ThemedTextInput from '@/components/ui/ThemedTextInput'
import { Notice } from './AdminUI'

export default function BuildingPicker({ buildings, selected, onChange, disabled }: {
  buildings: Building[]; selected: number[]; onChange: (ids: number[]) => void; disabled?: boolean
}) {
  const theme = useAppTheme()
  const [search, setSearch] = useState('')
  const filtered = buildings.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()))
  return <View style={{ gap: 8 }}>
    <ThemedText title style={{ fontWeight: '700' }}>Assigned buildings</ThemedText>
    <ThemedText>Select at least one building.</ThemedText>
    {buildings.length > 0 && <ThemedTextInput value={search} onChangeText={setSearch} placeholder="Search buildings" editable={!disabled} />}
    <ThemedText>{selected.length} <ThemedText>buildings selected</ThemedText></ThemedText>
    {filtered.map((item) => {
      const checked = selected.includes(item.id)
      return <Pressable key={item.id} disabled={disabled} accessibilityRole="checkbox" accessibilityState={{ checked, disabled: !!disabled }}
        onPress={() => onChange(checked ? selected.filter((id) => id !== item.id) : [...selected, item.id])}
        style={[styles.option, { backgroundColor: theme.uiBackground, borderColor: checked ? theme.primary : theme.border }]}>
        <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={23} color={theme.primary} />
        <ThemedText title translate={false} style={{ flex: 1 }}>{item.name}</ThemedText>
      </Pressable>
    })}
    {filtered.length === 0 && <Notice message={buildings.length ? 'No matching buildings.' : 'No buildings available. A manager must have a building.'} />}
  </View>
}
const styles = StyleSheet.create({
  option: { padding: 12, minHeight: 48, borderWidth: 1, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
})
