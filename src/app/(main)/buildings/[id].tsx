import { useLocalSearchParams } from 'expo-router'
import BuildingsScreen from '@/components/admin/BuildingsScreen'

export default function BuildingDetails() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <BuildingsScreen buildingId={Number(id)} />
}
