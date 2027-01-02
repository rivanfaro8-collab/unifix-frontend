import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { View } from 'react-native'
import { adminKeys, syncManagerBuildings, buildingsForUniversity } from '@/features/admin/admin.service'
import { adminQueries } from '@/features/admin/admin.cache'
import { getAuthErrorMessage } from '@/features/auth/auth.service'
import BuildingPicker from './BuildingPicker'
import { ActionButton, Loading, Notice } from './AdminUI'

export function useManagerBuildingDraft(userId: number, universityId: number | null, enabled: boolean) {
  const client = useQueryClient()
  const buildings = useQuery({ ...adminQueries.buildings, enabled })
  const assigned = useQuery({ ...adminQueries.managerBuildings(userId), enabled })
  const [draft, setDraft] = useState<number[] | null>(null)
  const available = buildingsForUniversity(buildings.data ?? [], universityId)
  const current = assigned.data?.map((item) => item.id) ?? []
  const invalid = (assigned.data ?? []).filter((b) => !available.some((a) => a.id === b.id))
  const selected = draft ?? current.filter((id) => available.some((b) => b.id === id))
  const changed = current.length !== selected.length || selected.some((id) => !current.includes(id))
  const known = selected.every((id) => available.some((b) => b.id === id))
  const ready = universityId !== null && buildings.isSuccess && assigned.isSuccess && !buildings.isFetching && !assigned.isFetching
  const valid = ready && selected.length > 0 && known

  async function save() {
    if (!changed) return
    if (!valid) throw new Error('Select at least one building.')
    try {
      const actual = await syncManagerBuildings(userId, selected, available)
      await client.cancelQueries({ queryKey: adminKeys.managerBuildings(userId), exact: true })
      client.setQueryData(adminKeys.managerBuildings(userId), actual)
      if (actual.length !== selected.length || selected.some((id) => !actual.some((item) => item.id === id))) {
        throw new Error('Building assignments changed on the server. Review the current selection.')
      }
      setDraft(null)
    } catch (error) {
      // An assignment update consists of multiple existing API calls. Read the
      // affected manager only after failure to reconcile any completed writes.
      await assigned.refetch()
      throw error
    }
  }
  return {
    universityId, available, invalid, selected, changed, known, valid, ready, save, setDraft,
    loading: buildings.isPending || assigned.isPending,
    error: buildings.isError || assigned.isError ? getAuthErrorMessage(buildings.error ?? assigned.error) : '',
    retry: () => { void buildings.refetch(); void assigned.refetch() },
  }
}

export default function ManagerBuildingEditor({ editor, busy }: {
  editor: ReturnType<typeof useManagerBuildingDraft>; busy: boolean
}) {
  if (editor.universityId === null) return <Notice error message="Manager university could not be determined." />
  if (editor.loading) return <Loading />
  if (editor.error) return <View>
    <Notice error message={editor.error} />
    <ActionButton label="Retry" disabled={busy} onPress={editor.retry} />
  </View>

  return <View style={{ gap: 5, marginTop: 12 }}>
    {editor.invalid.length > 0 && <Notice error message={'Existing assignments outside this university will be removed when you save: ' + editor.invalid.map((b) => b.name).join(', ')} />}
    <BuildingPicker buildings={editor.available} selected={editor.selected} onChange={editor.setDraft} disabled={busy || !editor.ready} />
    {!editor.known && <Notice error message="A selected building is no longer available. Refresh and try again." />}
    {!editor.selected.length && <Notice error message="Select at least one building." />}
  </View>
}
