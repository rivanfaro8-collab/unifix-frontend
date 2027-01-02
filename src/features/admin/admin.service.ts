import api from '@/api/client'
import type { AuthUser } from '@/features/auth/auth.service'
import type { AccountType, ScopeType } from './access'

interface ApiResponse<T> { success: boolean; message: string; data: T }

export type Organization = { id: number; name: string; is_active: number | boolean }
export type NamedRecord = { id: number; name: string }
export type Building = NamedRecord & { university_id: number | null }
export type Floor = NamedRecord & { building?: NamedRecord }
export type Room = NamedRecord & { code: string; floor?: NamedRecord; is_active: boolean | number }
export type Faculty = Organization & { university?: NamedRecord; admin?: NamedRecord | null }
export type Department = Organization & { faculty?: NamedRecord; admin?: NamedRecord | null }
export type ManagedUser = Omit<AuthUser, 'scopes' | 'is_active'> & {
  is_active: number | boolean
  scopes?: { user_scope_id: number; role_id: number; role_name: string; scope_type: ScopeType; scope_id: number | null }[]
}

export type CreateAccount = {
  name: string
  email: string
  phone: string
  password: string
  password_confirmation: string
  type: AccountType
  role: string
  scope_type: ScopeType
  scope_id: number
  building_ids?: number[]
}

// The backend returns an array, not pagination metadata. Read pages until the final page.
// Fail rather than showing an incorrect total if the server ignores pagination.
async function allPages<T extends { id: number }>(path: string, params: Record<string, string | number> = {}, signal?: AbortSignal): Promise<T[]> {
  const result: T[] = []
  const seen = new Set<number>()
  for (let page = 1; page <= 100; page++) {
    const { data } = await api.get<ApiResponse<T[]>>(path, { params: { ...params, page, per_page: 100 }, signal })
    if (!data.success || !Array.isArray(data.data)) throw new Error(data.message || 'Unable to load data.')
    for (const item of data.data) {
      if (seen.has(item.id)) throw new Error('The server returned overlapping pages. Refresh and try again.')
      seen.add(item.id)
      result.push(item)
    }
    if (data.data.length < 100) return result
  }
  throw new Error('Too many records. Server-side pagination is required.')
}

export const adminKeys = {
  users: ['admin', 'users'] as const,
  universities: ['admin', 'universities'] as const,
  buildings: ['admin', 'buildings'] as const,
  floors: ['admin', 'floors'] as const,
  rooms: ['admin', 'rooms'] as const,
  buildingDepartments: (id: number) => ['admin', 'building-departments', id] as const,
  allFaculties: ['admin', 'faculties'] as const,
  allDepartments: ['admin', 'departments'] as const,
  managerBuildings: (userId: number) => ['admin', 'manager-buildings', userId] as const,
  faculties: (universityId: number | null) => ['admin', 'faculties', universityId] as const,
  departments: (facultyId: number | null) => ['admin', 'departments', facultyId] as const,
}

export const listUsers = (signal?: AbortSignal) => allPages<ManagedUser>('/users', {}, signal)
export const listUniversities = (signal?: AbortSignal) => allPages<Organization>('/universities', {}, signal)
export const listAllFaculties = (signal?: AbortSignal) => allPages<Faculty>('/faculties', {}, signal)
export const listAllDepartments = (signal?: AbortSignal) => allPages<Department>('/departments', {}, signal)
export const listFaculties = (universityId: number, signal?: AbortSignal) =>
  allPages<Faculty>('/faculties', { 'filter[university_id]': universityId }, signal)
export const listDepartments = (facultyId: number, signal?: AbortSignal) =>
  allPages<Department>('/departments', { 'filter[faculty_id]': facultyId }, signal)

export async function createAccount(payload: CreateAccount) {
  if (payload.role === 'MANAGER' && (!payload.building_ids?.length
      || payload.building_ids.some((id) => !Number.isInteger(id) || id <= 0)
      || new Set(payload.building_ids).size !== payload.building_ids.length)) {
    throw new Error('Select at least one building.')
  }
  const { data } = await api.post<ApiResponse<ManagedUser>>('/auth/register', payload)
  if (!data.success) throw new Error(data.message)
  return data.data
}
export async function updateAccount(id: number, payload: { name: string; phone: string; email?: string }) {
  const { data } = await api.put<ApiResponse<ManagedUser>>(`/users/${id}`, payload)
  if (!data.success) throw new Error(data.message)
  return data.data
}
export async function resetAccountPassword(id: number, password: string, confirmation: string) {
  const { data } = await api.post<ApiResponse<unknown>>(`/users/${id}/reset-password`, {
    password, password_confirmation: confirmation,
  })
  if (!data.success) throw new Error(data.message)
}

export async function deleteAccount(id: number) {
  const { data } = await api.delete<ApiResponse<unknown>>(`/users/${id}`)
  if (!data.success) throw new Error(data.message)
}

export async function setAccountActive(id: number, active: boolean) {
  const { data } = await api.post<ApiResponse<ManagedUser>>(`/users/${id}/${active ? 'activate' : 'deactivate'}`)
  if (!data.success) throw new Error(data.message)
  return data.data
}
export async function createUniversity(name: string) {
  const { data } = await api.post<ApiResponse<Organization>>('/universities', { name })
  if (!data.success) throw new Error(data.message)
  return data.data
}
export async function updateUniversity(id: number, name: string) {
  const { data } = await api.put<ApiResponse<Organization>>(`/universities/${id}`, { name })
  if (!data.success) throw new Error(data.message)
  return data.data
}

export type OrganizationKind = 'university' | 'faculty' | 'department'

const organizationPaths = { university: '/universities', faculty: '/faculties', department: '/departments' } as const
export const listBuildings = (signal?: AbortSignal) => allPages<Building>('/buildings', {}, signal)
export const listManagerBuildings = (id: number, signal?: AbortSignal) =>
  allPages<Building>(`/managers/${id}/buildings`, {}, signal)
export const listDepartmentBuildings = (id: number, signal?: AbortSignal) =>
  allPages<Building>(`/departments/${id}/department-buildings`, {}, signal)

export async function createOrganization(kind: OrganizationKind, name: string, parentId?: number) {
  if (kind !== 'university' && !parentId) throw new Error('Select the assigned location.')
  const payload = kind === 'university' ? { name } : kind === 'faculty'
    ? { name, university_id: parentId, admin_id: null, is_active: true }
    : { name, faculty_id: parentId, admin_id: null, is_active: true }
  const { data } = await api.post<ApiResponse<Organization>>(organizationPaths[kind], payload)
  if (!data.success) throw new Error(data.message)
  return data.data
}

export async function updateOrganization(kind: OrganizationKind, id: number, name: string, is_active: boolean) {
  // Do not change parent or admin_id from the hierarchy editor.
  const { data } = await api.put<ApiResponse<Organization>>(`${organizationPaths[kind]}/${id}`, { name, is_active })
  if (!data.success) throw new Error(data.message)
  return data.data
}

// Conservative preflight until the backend deletion policy is agreed. This is
// not a substitute for transactional server-side guards against concurrent changes.
export async function checkOrganizationDeletion(kind: OrganizationKind, item: Organization & { admin?: NamedRecord | null }) {
  const { data } = await api.get<ApiResponse<Organization & { admin?: NamedRecord | null }>>(`${organizationPaths[kind]}/${item.id}`)
  if (!data.success || !data.data || data.data.id !== item.id) throw new Error(data.message || 'Unable to load data.')
  if (kind !== 'university' && data.data.admin === undefined) throw new Error('Cannot verify leadership assignment. Deletion is blocked.')
  if (data.data.admin) throw new Error('Remove the leadership assignment before deleting this record.')
  const [users, dependencies] = await Promise.all([
    listUsers(),
    kind === 'university' ? listFaculties(item.id) : kind === 'faculty' ? listDepartments(item.id) : listDepartmentBuildings(item.id),
  ])
  if (dependencies.length) throw new Error('This record contains related records. Deletion is blocked for now.')
  const scopeType = kind.toUpperCase()
  // Missing scope data is unsafe: do not proceed if a response omits it.
  if (users.some((user) => !Array.isArray(user.scopes))) throw new Error('Cannot verify user assignments. Deletion is blocked.')
  if (users.some((user) => user.scopes?.some((scope) => scope.scope_type === scopeType && scope.scope_id === item.id))) {
    throw new Error('Users are assigned to this record. Deletion is blocked for now.')
  }
}

export async function deleteOrganization(kind: OrganizationKind, id: number) {
  const { data } = await api.delete<ApiResponse<unknown>>(`${organizationPaths[kind]}/${id}`)
  if (!data.success) throw new Error(data.message)
}

export async function assignManagerBuilding(userId: number, buildingId: number) {
  const { data } = await api.post<ApiResponse<unknown>>(`/managers/${userId}/assign-manager`, { building_id: buildingId })
  if (!data.success) throw new Error(data.message)
}

export async function removeManagerBuilding(userId: number, buildingId: number) {
  const { data } = await api.delete<ApiResponse<unknown>>(`/buildings/${buildingId}/managers/${userId}`)
  if (!data.success) throw new Error(data.message)
}

// Add new buildings first, never remove the last assignment, and report partial
// failure to callers; they must reload the actual assignments before retrying.
export async function syncManagerBuildings(userId: number, selected: number[], available: Building[]) {
  const desired = [...new Set(selected)]
  if (!desired.length) throw new Error('Select at least one building.')
  const current = await listManagerBuildings(userId)
  if (desired.some((id) => !available.some((building) => building.id === id))) {
    throw new Error('A selected building is no longer available. Refresh and try again.')
  }
  const previous = current.map((building) => building.id)
  for (const id of desired.filter((id) => !previous.includes(id))) await assignManagerBuilding(userId, id)
  // Verify additions before removing any previous assignments.
  const afterAdditions = await listManagerBuildings(userId)
  if (desired.some((id) => !afterAdditions.some((item) => item.id === id))) {
    throw new Error('Building assignments changed on the server. Review the current selection.')
  }
  for (const id of previous.filter((id) => !desired.includes(id))) await removeManagerBuilding(userId, id)
  return listManagerBuildings(userId)
}

export async function getScopeName(scopeType: ScopeType, scopeId: number, signal?: AbortSignal) {
  const kind = scopeType === 'UNIVERSITY' ? 'university' : scopeType === 'FACULTY' ? 'faculty' : scopeType === 'DEPARTMENT' ? 'department' : null
  if (!kind) throw new Error('Unable to load data.')
  const { data } = await api.get<ApiResponse<NamedRecord>>(`${organizationPaths[kind]}/${scopeId}`, { signal })
  if (!data.success || data.data?.id !== scopeId) throw new Error(data.message || 'Unable to load data.')
  return data.data.name
}

// Physical locations belong directly to a university. Department links are optional.
export const listFloors = (signal?: AbortSignal) => allPages<Floor>('/floors', {}, signal)
export const listRooms = (signal?: AbortSignal) => allPages<Room>('/rooms', {}, signal)
export const listFloorRooms = (id: number, signal?: AbortSignal) =>
  allPages<Room>('/rooms', { 'filter[floor_id]': id }, signal)

export const listBuildingDepartments = (id: number, signal?: AbortSignal) =>
  allPages<NamedRecord>(`/buildings/${id}/building-departments`, {}, signal)

async function locationWrite<T>(method: 'post' | 'put', path: string, payload: object): Promise<T> {
  const { data } = await api[method]<ApiResponse<T>>(path, payload)
  if (!data.success || !data.data) throw new Error(data.message || 'Unable to save location.')
  return data.data
}
export const createBuilding = (name: string, university_id: number) => locationWrite<Building>('post', '/buildings', { name, university_id })
export const updateBuilding = (id: number, name: string, university_id: number) => locationWrite<Building>('put', `/buildings/${id}`, { name, university_id })
export function isOtherRoom(room: Pick<Room, 'name' | 'code'>) {
  return /^others?$/i.test(room.name?.trim() ?? '') || /^other-/i.test(room.code?.trim() ?? '')
}
export function otherRoomCode(buildingId: number) {
  return `OTHER-${buildingId}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}
export async function createFloor(building: Building, name: string): Promise<Floor> {
  // Supported nested payload creates both records in the existing backend transaction.
  // The create resource omits the room ID and parent; attach the known parent locally.
  const floor = await locationWrite<Floor>('post', '/floors', {
    building_id: building.id, name, rooms: [{ name: 'Other', code: otherRoomCode(building.id) }],
  })
  return { ...floor, building }
}
export const renameFloor = (id: number, name: string) => locationWrite<Floor>('put', `/floors/${id}`, { name })
export async function createRoom(floor: Floor, name: string, code: string) {
  const room = await locationWrite<Room>('post', '/rooms', { floor_id: floor.id, name, code, is_active: true })
  return { ...room, floor: { id: floor.id, name: floor.name } }
}
export const updateRoom = (id: number, name: string, code: string) => locationWrite<Room>('put', `/rooms/${id}`, { name, code })
export type LocationKind = 'building' | 'floor' | 'room'
export async function deleteLocation(kind: LocationKind, id: number) {
  // Existing foreign keys restrict maintenance-history deletion; the building/floor
  // controllers roll back their child deletions if any foreign key rejects the write.
  const { data } = await api.delete<ApiResponse<unknown>>(`/${kind}s/${id}`)
  if (!data.success) throw new Error(data.message)
}
export async function changeBuildingDepartment(buildingId: number, departmentId: number, add: boolean) {
  const { data } = add
    ? await api.post<ApiResponse<unknown>>(`/buildings/${buildingId}/assign-department`, { department_id: departmentId })
    : await api.delete<ApiResponse<unknown>>(`/buildings/${buildingId}/departments/${departmentId}`)
  if (!data.success) throw new Error(data.message)
}

export function buildingsForUniversity(buildings: Building[], universityId: number | null): Building[] {
  return universityId === null ? [] : buildings.filter((building) => building.university_id === universityId)
}

export function managerUniversityId(user: ManagedUser): number | null {
  const scopes = user.scopes?.filter((scope) => scope.role_name === 'MANAGER' && scope.scope_type === 'UNIVERSITY') ?? []
  const ids = [...new Set(scopes.map((scope) => scope.scope_id))]
  return ids.length === 1 && typeof ids[0] === 'number' && ids[0] > 0 ? ids[0] : null
}
