import { Ionicons } from '@expo/vector-icons'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useAppTheme } from '@/store/theme-store'
import ThemedView from '@/components/ui/ThemedView'
import ThemedText from '@/components/ui/ThemedText'
import ThemedButton from '@/components/ui/ThemedButton'

export function ActionButton({ label, onPress, disabled, danger, icon }: {
  label: string; onPress: () => void; disabled?: boolean; danger?: boolean; icon?: keyof typeof Ionicons.glyphMap
}) {
  const theme = useAppTheme()
  return (
    <ThemedButton accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={[styles.action, danger && { backgroundColor: theme.danger }]}>
      {icon && <Ionicons name={icon} color="#FFFFFF" size={20} />}
      <ThemedText style={styles.white}>{label}</ThemedText>
    </ThemedButton>
  )
}

export function Notice({ message, error = false }: { message: string; error?: boolean }) {
  const theme = useAppTheme()
  return <ThemedText accessibilityLiveRegion="polite" style={{ color: error ? theme.danger : theme.text, marginVertical: 8 }}>{message}</ThemedText>
}

export function Loading() {
  const theme = useAppTheme()
  return <ActivityIndicator size="large" color={theme.primary} style={{ margin: 24 }} />
}

export function AdminModal({ title, children, onClose, busy = false }: {
  title: string; children: ReactNode; onClose: () => void; busy?: boolean
}) {
  const theme = useAppTheme()
  const { t } = useTranslation()
  return (
    <Modal visible animationType="slide" onRequestClose={() => { if (!busy) onClose() }}>
      <ThemedView safe style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
            <ThemedText title style={styles.title}>{title}</ThemedText>
            <Pressable disabled={busy} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('Close')} hitSlop={10}>
              <Ionicons name="close" size={28} color={theme.title} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </ThemedView>
    </Modal>
  )
}

export function ChoiceField<T extends string | number>({ label, value, options, onChange, disabled }: {
  label: string; value: T | null; options: { value: T; label: string; translated?: boolean }[]; onChange: (value: T) => void; disabled?: boolean
}) {
  const theme = useAppTheme()
  const [open, setOpen] = useState(false)
  const selected = options.find((item) => item.value === value)
  return (
    <View style={{ gap: 6, marginBottom: 12 }}>
      <ThemedText title style={styles.label}>{label}</ThemedText>
      <Pressable disabled={disabled || options.length === 0} onPress={() => setOpen(!open)}
        accessibilityRole="button" accessibilityState={{ expanded: open, disabled: !!disabled || !options.length }}
        style={[styles.choice, { backgroundColor: theme.uiBackground, borderColor: theme.border }]}>
        <ThemedText translate={selected?.translated ?? true} style={{ flex: 1 }}>{selected?.label ?? 'Select an option'}</ThemedText>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.title} />
      </Pressable>
      {open && !disabled && options.map((item) => (
        <Pressable key={String(item.value)} onPress={() => { onChange(item.value); setOpen(false) }}
          style={[styles.choice, { borderColor: theme.border, backgroundColor: theme.background }]}>
          <ThemedText translate={item.translated ?? true} title style={{ flex: 1 }}>{item.label}</ThemedText>
          {item.value === value && <Ionicons name="checkmark" size={18} color={theme.primary} />}
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginVertical: 5 },
  white: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1 },
  title: { fontSize: 22, fontWeight: '800', flex: 1 },
  form: { padding: 20, paddingBottom: 40, gap: 10 },
  label: { fontSize: 14, fontWeight: '700' },
  choice: { borderWidth: 1, borderRadius: 8, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
})
