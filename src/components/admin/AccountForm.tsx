import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { View } from 'react-native'
import { getAuthErrorMessage } from '@/features/auth/auth.service'
import { ACCOUNT_TYPES, universityAdminId, type AccountType } from '@/features/admin/access'
import { adminKeys, createAccount, buildingsForUniversity } from '@/features/admin/admin.service'
import { adminQueries, cacheUser } from '@/features/admin/admin.cache'
import ThemedTextInput from '@/components/ui/ThemedTextInput'
import ThemedText from '@/components/ui/ThemedText'
import { ActionButton, AdminModal, ChoiceField, Loading, Notice } from './AdminUI'
import BuildingPicker from './BuildingPicker'
import { useAuthStore } from '@/store/auth-store'

export default function AccountForm({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const fixedUniversity = universityAdminId(useAuthStore((state) => state.user))
  const availableTypes = ACCOUNT_TYPES.filter((item) => fixedUniversity === null || item.role !== 'ADMIN')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [type, setType] = useState<AccountType | null>(null)
  const [selectedUniversity, setUniversityId] = useState<number | null>(null)
  const universityId = fixedUniversity ?? selectedUniversity
  const [facultyId, setFacultyId] = useState<number | null>(null)
  const [departmentId, setDepartmentId] = useState<number | null>(null)
  const [buildingIds, setBuildingIds] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const account = availableTypes.find((item) => item.type === type)

  const buildings = useQuery(adminQueries.buildings)
  const availableBuildings = buildingsForUniversity(buildings.data ?? [], universityId)
  const validBuildingSelection = buildingIds.length > 0 && buildingIds.every((id) => availableBuildings.some((building) => building.id === id))
  const universities = useQuery(adminQueries.universities)
  const faculties = useQuery(adminQueries.faculties)
  const departments = useQuery(adminQueries.departments)

  async function submit() {
    if (busy) return
    setError('')
    if (!name.trim() || !email.trim() || !phone.trim() || !password || !confirmation || !account) {
      setError('Complete all required fields.'); return
    }
    if (!/^07[0-9]{9}$/.test(phone.trim())) { setError('Enter a valid Iraqi phone number.'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    if (password !== confirmation) { setError('Passwords do not match'); return }
    const scopeId = account.scope === 'UNIVERSITY' ? universityId : account.scope === 'FACULTY' ? facultyId : departmentId
    if (scopeId === null) { setError('Select the assigned location.'); return }
    if (!universities.isSuccess || !universities.data.some((item) => item.id === universityId && !!item.is_active)
      || (account.scope !== 'UNIVERSITY' && (!faculties.isSuccess || !faculties.data.some((item) => item.id === facultyId && !!item.is_active && item.university?.id === universityId)))
      || (account.scope === 'DEPARTMENT' && (!departments.isSuccess || !departments.data.some((item) => item.id === departmentId && !!item.is_active && item.faculty?.id === facultyId)))) {
      setError('Select the assigned location.'); return
    }
    if (account.role === 'MANAGER' && (!buildings.isSuccess || !validBuildingSelection)) {
      setError('Select at least one building.'); return
    }
    setBusy(true)
    try {
      const created = await createAccount({
        name: name.trim(), email: email.trim(), phone: phone.trim(),
        password, password_confirmation: confirmation, type: account.type,
        role: account.role, scope_type: account.scope, scope_id: scopeId,
        ...(account.role === 'MANAGER' ? { building_ids: buildingIds } : {}),
      })
      setPassword(''); setConfirmation('')
      if (account.role === 'MANAGER') {
        queryClient.setQueryData(adminKeys.managerBuildings(created.id), buildings.data?.filter((b) => buildingIds.includes(b.id)))
      }
      await cacheUser(queryClient, created)
      onClose()
    } catch (err) { setError(getAuthErrorMessage(err)) }
    finally { setBusy(false) }
  }

  return (
    <AdminModal title="Create account" onClose={onClose} busy={busy}>
      <ThemedText title>Name</ThemedText>
      <ThemedTextInput value={name} onChangeText={setName} placeholder="Name" editable={!busy} />
      <ThemedText title>Email</ThemedText>
      <ThemedTextInput value={email} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} editable={!busy} />
      <ThemedText title>Phone</ThemedText>
      <ThemedTextInput value={phone} onChangeText={setPhone} placeholder="07700000000" keyboardType="phone-pad" editable={!busy} />
      <ThemedText title>Password</ThemedText>
      <ThemedTextInput value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" placeholder="Password" editable={!busy} />
      <ThemedText title>Confirm password</ThemedText>
      <ThemedTextInput value={confirmation} onChangeText={setConfirmation} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" placeholder="Confirm password" editable={!busy} />
      <ChoiceField<AccountType> label="Account type" value={type} options={availableTypes.map((item) => ({ value: item.type, label: item.type }))}
        disabled={busy} onChange={(value) => { setType(value); setUniversityId(null); setFacultyId(null); setDepartmentId(null); setBuildingIds([]) }} />
      {account && <View>
        {universities.isPending && <Loading />}
        {universities.isError && <><Notice error message={getAuthErrorMessage(universities.error)} /><ActionButton label="Retry" onPress={() => void universities.refetch()} /></>}
        {fixedUniversity !== null ? <View style={{ gap: 4 }}>
          <ThemedText title>University</ThemedText>
          <ThemedText translate={false}>{universities.data?.find((u) => u.id === fixedUniversity)?.name ?? '—'}</ThemedText>
        </View> : <ChoiceField<number> label="University" value={universityId}
          options={(universities.data ?? []).filter((item) => !!item.is_active).map((item) => ({ value: item.id, label: item.name, translated: false }))}
          disabled={busy} onChange={(value) => { setUniversityId(value); setFacultyId(null); setDepartmentId(null); setBuildingIds([]) }} />}
        {universities.isSuccess && !universities.data.some((item) => !!item.is_active) && <Notice message="No active universities found." />}
        {universityId !== null && account.scope !== 'UNIVERSITY' && <>
          {faculties.isPending && <Loading />}
          {faculties.isError && <><Notice error message={getAuthErrorMessage(faculties.error)} /><ActionButton label="Retry" onPress={() => void faculties.refetch()} /></>}
          <ChoiceField<number> label="Faculty" value={facultyId}
            options={(faculties.data ?? []).filter((item) => !!item.is_active && item.university?.id === universityId).map((item) => ({ value: item.id, label: item.name, translated: false }))}
            disabled={busy} onChange={(value) => { setFacultyId(value); setDepartmentId(null) }} />
          {faculties.isSuccess && !faculties.data.some((item) => !!item.is_active && item.university?.id === universityId) && <Notice message="No active faculties found." />}
        </>}
        {facultyId !== null && account.scope === 'DEPARTMENT' && <>
          {departments.isPending && <Loading />}
          {departments.isError && <><Notice error message={getAuthErrorMessage(departments.error)} /><ActionButton label="Retry" onPress={() => void departments.refetch()} /></>}
          <ChoiceField<number> label="Department" value={departmentId}
            options={(departments.data ?? []).filter((item) => !!item.is_active && item.faculty?.id === facultyId).map((item) => ({ value: item.id, label: item.name, translated: false }))}
            disabled={busy} onChange={setDepartmentId} />
          {departments.isSuccess && !departments.data.some((item) => !!item.is_active && item.faculty?.id === facultyId) && <Notice message="No active departments found." />}
        </>}
      </View>}
      {account?.role === 'MANAGER' && universityId !== null && <>
        {buildings.isPending ? <Loading /> : buildings.isError ? <>
          <Notice error message={getAuthErrorMessage(buildings.error)} />
          <ActionButton label="Retry" onPress={() => void buildings.refetch()} disabled={busy} />
        </> : <BuildingPicker buildings={availableBuildings} selected={buildingIds} onChange={setBuildingIds} disabled={busy || universityId === null} />}
      </>}
      {error ? <Notice error message={error} /> : null}
      <ActionButton label={busy ? 'Saving...' : 'Create account'} disabled={busy || (account?.role === 'MANAGER' && (!validBuildingSelection || !buildings.isSuccess || universityId === null))} onPress={() => void submit()} />
    </AdminModal>
  )
}
