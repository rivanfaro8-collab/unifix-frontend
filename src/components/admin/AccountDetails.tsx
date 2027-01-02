import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { getAuthErrorMessage } from '@/features/auth/auth.service'
import { setAccountActive, updateAccount, resetAccountPassword, deleteAccount, managerUniversityId, type ManagedUser } from '@/features/admin/admin.service'
import { displayAccountType, universityAdminId } from '@/features/admin/access'
import { adminQueries, cacheUser, removeCachedUser, scopeName } from '@/features/admin/admin.cache'
import ThemedText from '@/components/ui/ThemedText'
import ThemedTextInput from '@/components/ui/ThemedTextInput'
import { ActionButton, AdminModal, Notice } from './AdminUI'
import { useAuthStore } from '@/store/auth-store'
import ManagerBuildingEditor, { useManagerBuildingDraft } from './ManagerBuildingEditor'

export default function AccountDetails({ user, onClose }: { user: ManagedUser; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [record, setRecord] = useState(user)
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [resetOpen, setResetOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [phone, setPhone] = useState(user.phone ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const me = useAuthStore((state) => state.user)
  const protectedAccount = user.id === me?.id || user.type === 'Super Admin' || user.roles?.some((role) => role.name === 'SUPER_ADMIN') ||
    (universityAdminId(me) !== null && (user.roles?.some((role) => role.name === 'ADMIN') || ['Admin', 'University Admin'].includes(user.type)))

  const isManager = user.roles?.some((role) => role.name === 'MANAGER') || user.type === 'Manager'
  const manager = useManagerBuildingDraft(user.id, managerUniversityId(record), !protectedAccount && isManager)
  const profileChanged = name.trim() !== record.name || email.trim() !== record.email || phone.trim() !== (record.phone ?? '')
  const assignmentChanged = isManager && manager.changed
  const canSave = !busy && (profileChanged || assignmentChanged) && (!assignmentChanged || manager.valid)

  async function save() {
    if (!canSave || protectedAccount) return
    setFailed(true); setMessage('')
    if (profileChanged && (!name.trim() || !/^07[0-9]{9}$/.test(phone.trim()))) { setMessage('Enter a name and a valid Iraqi phone number.'); return }
    if (profileChanged && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setMessage('Enter a valid email address.'); return }
    setBusy(true)
    let profileSaved = false
    try {
      if (profileChanged) {
        const updated = await updateAccount(user.id, { name: name.trim(), phone: phone.trim(), email: email.trim() })
        const merged = { ...record, ...updated, roles: updated.roles ?? record.roles, scopes: updated.scopes ?? record.scopes }
        setRecord(merged)
        await cacheUser(queryClient, merged)
        setName(updated.name); setEmail(updated.email); setPhone(updated.phone ?? '')
        profileSaved = true
      }
      if (assignmentChanged) await manager.save()
      setFailed(false); setMessage('Account updated.')
    } catch (err) {
      setMessage((profileSaved ? t('Account details saved, but building assignments need attention.') + '\n' : '') + getAuthErrorMessage(err))
    }
    finally { setBusy(false) }
  }

  async function changeStatus() {
    if (busy || protectedAccount) return
    setBusy(true); setMessage('')
    try {
      const updated = await setAccountActive(user.id, !record.is_active)
      setRecord((previous) => ({ ...previous, is_active: updated.is_active }))
      await cacheUser(queryClient, { ...record, ...updated, roles: updated.roles ?? record.roles, scopes: updated.scopes ?? record.scopes })
      setFailed(false); setMessage('Account updated.')
    } catch (err) { setFailed(true); setMessage(getAuthErrorMessage(err)) }
    finally { setBusy(false) }
  }

  function confirmStatus() {
    Alert.alert(t(record.is_active ? 'Deactivate account?' : 'Activate account?'),
      t(record.is_active ? 'This user will no longer be able to access the app.' : 'This user will be able to access the app again.'),
      [{ text: t('Cancel'), style: 'cancel' }, { text: t('Confirm'), style: record.is_active ? 'destructive' : 'default', onPress: () => void changeStatus() }])
  }

  async function resetPassword() {
    if (busy || protectedAccount) return
    setFailed(true); setMessage('')
    if (password.length < 8) { setMessage('Password must be at least 8 characters.'); return }
    if (password !== confirmation) { setMessage('Passwords do not match'); return }
    setBusy(true)
    try {
      await resetAccountPassword(user.id, password, confirmation)
      setPassword(''); setConfirmation(''); setResetOpen(false)
      setFailed(false); setMessage('Password reset successfully. Existing sessions have been revoked.')
    } catch (err) { setMessage(getAuthErrorMessage(err)) }
    finally { setBusy(false) }
  }

  async function remove() {
    if (busy || protectedAccount) return
    setBusy(true); setFailed(true); setMessage('')
    try {
      await deleteAccount(user.id)
      await removeCachedUser(queryClient, user.id)
      onClose()
    } catch (err) { setMessage(getAuthErrorMessage(err)) }
    finally { setBusy(false) }
  }

  function confirmDeletion() {
    Alert.alert(t('Delete user'), `${record.name}\n\n${t('Permanently delete this account? This cannot be undone.')}`, [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Confirm'), style: 'destructive', onPress: () => void remove() },
    ])
  }

  return (
    <AdminModal title="Account details" onClose={onClose} busy={busy}>
      <ThemedText title style={styles.heading}>{t(displayAccountType(record))}</ThemedText>
      <ThemedText title>Email</ThemedText>
      <ThemedTextInput value={email} onChangeText={setEmail} editable={!busy && !protectedAccount} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <ThemedText>{record.is_active ? 'Active' : 'Inactive'}</ThemedText>
      <ThemedText title>Name</ThemedText>
      <ThemedTextInput value={name} onChangeText={setName} editable={!busy && !protectedAccount} />
      <ThemedText title>Phone</ThemedText>
      <ThemedTextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={!busy && !protectedAccount} />
      {!!record.scopes?.length && <View style={{ gap: 5 }}>
        <ThemedText title>Assigned scopes</ThemedText>
        {record.scopes.map((scope) => <ScopeLabel key={scope.user_scope_id} scope={scope} />)}
      </View>}
      {protectedAccount ? <Notice message="This account cannot be managed from here." /> : <>
        {isManager && <ManagerBuildingEditor editor={manager} busy={busy} />}
        {resetOpen && <View style={{ gap: 8, marginTop: 12 }}>
          <ThemedText title>Reset password</ThemedText>
          <Notice message="Resetting this password will sign the user out of existing sessions." />
          <ThemedTextInput value={password} onChangeText={setPassword} editable={!busy} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" placeholder="New password" />
          <ThemedTextInput value={confirmation} onChangeText={setConfirmation} editable={!busy} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" placeholder="Confirm password" />
          <ActionButton label="Cancel" onPress={() => { setResetOpen(false); setPassword(''); setConfirmation(''); setMessage('') }} disabled={busy} />
        </View>}
        <View style={styles.actions}>
          <ActionButton label={busy ? 'Saving...' : 'Save changes'} onPress={() => void save()} disabled={!canSave} />
          <ActionButton label={resetOpen ? 'Confirm password reset' : 'Reset password'} icon="key-outline"
            onPress={() => { if (resetOpen) void resetPassword(); else { setResetOpen(true); setMessage('') } }} disabled={busy} />
          <ActionButton label={record.is_active ? 'Deactivate account' : 'Activate account'} onPress={confirmStatus} danger={!!record.is_active} disabled={busy} />
          <ActionButton label="Delete account" icon="trash-outline" onPress={confirmDeletion} disabled={busy} danger />
        </View>
      </>}
      {message ? <Notice message={message} error={failed} /> : null}
    </AdminModal>
  )
}

function ScopeLabel({ scope }: { scope: NonNullable<ManagedUser['scopes']>[number] }) {
  const { t } = useTranslation()
  const universities = useQuery(adminQueries.universities)
  const faculties = useQuery(adminQueries.faculties)
  const departments = useQuery(adminQueries.departments)
  const name = scopeName(scope.scope_type, scope.scope_id, universities.data ?? [], faculties.data ?? [], departments.data ?? [])
  return <ThemedText translate={false}>{t(scope.scope_type)}: {name ?? (scope.scope_id === null ? t('Not assigned') : '#' + scope.scope_id)}</ThemedText>
}

const styles = StyleSheet.create({ heading: { fontSize: 20, fontWeight: '800' }, actions: { gap: 5, marginTop: 16 } })
