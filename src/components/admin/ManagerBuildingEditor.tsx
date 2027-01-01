import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { View } from 'react-native'
import { adminKeys, listBuildings, listManagerBuildings, syncManagerBuildings } from '@/features/admin/admin.service'
import { getAuthErrorMessage } from '@/features/auth/auth.service'
import BuildingPicker from './BuildingPicker'
import { ActionButton, Loading, Notice } from './AdminUI'

export default function ManagerBuildingEditor({ userId, busy, setBusy }: {
  userId: number; busy: boolean; setBusy: (busy: boolean) => void
}) {
  const client = useQueryClient()
  const buildings = useQuery({ queryKey: adminKeys.buildings, queryFn: ({ signal }) => listBuildings(signal) })
  const assigned = useQuery({
    queryKey: adminKeys.managerBuildings(userId),
    queryFn: ({ signal }) => listManagerBuildings(userId, signal),
  })
  const [draft, setDraft] = useState<number[] | null>(null)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const selected = draft ?? assigned.data?.map((item) => item.id) ?? []
  const current = assigned.data?.map((item) => item.id) ?? []
  const changed = current.length !== selected.length || selected.some((id) => !current.includes(id))
  const available = buildings.data ?? []
  const known = selected.every((id) => available.some((b) => b.id === id))
  async function save() {
    if (busy || !changed || !selected.length || !known || !assigned.isSuccess || !buildings.isSuccess) return
    setBusy(true); setMessage(''); setFailed(false)
    try {
      const actual = await syncManagerBuildings(userId, selected, available)
      client.setQueryData(adminKeys.managerBuildings(userId), actual)
      setDraft(null)
      if (actual.length !== selected.length || selected.some((id) => !actual.some((item) => item.id === id))) {
        setFailed(true); setMessage('Building assignments changed on the server. Review the current selection.')
      } else setMessage('Building assignments updated.')
    } catch (err) {
      setFailed(true)
      setMessage(getAuthErrorMessage(err))
      setDraft(null)
      // Separate API calls may have partially succeeded. Show actual server state,
      // not the failed draft, and disable editing if the reload also fails.
      await assigned.refetch()
    } finally {
      setBusy(false)
    }
  }
  if (buildings.isPending || assigned.isPending || (assigned.isFetching && draft === null && !busy)) return <Loading />
  if (buildings.isError || assigned.isError) return <View>
    <Notice error message={message || getAuthErrorMessage(buildings.error ?? assigned.error)} />
    <ActionButton label="Retry" disabled={busy} onPress={() => { setDraft(null); void buildings.refetch(); void assigned.refetch() }} />
  </View>
  const options = [...available, ...(assigned.data ?? []).filter((b) => !available.some((a) => a.id === b.id))]
  return <View style={{ gap: 5, marginTop: 12 }}>
    <BuildingPicker buildings={options} selected={selected} onChange={setDraft} disabled={busy || assigned.isFetching} />
    {!known && <Notice error message="A selected building is no longer available. Refresh and try again." />}
    {!selected.length && <Notice error message="Select at least one building." />}
    <ActionButton label="Save building assignments" disabled={busy || !changed || !selected.length || !known || assigned.isFetching || buildings.isFetching} onPress={() => void save()} />
    {message ? <Notice message={message} error={failed} /> : null}
  </View>
}
