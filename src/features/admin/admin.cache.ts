import { queryOptions, type QueryClient } from '@tanstack/react-query'
import {
  adminKeys, listUsers, listUniversities, listAllFaculties, listAllDepartments, listBuildings, listFloors, listRooms, listManagerBuildings, managerUniversityId,
  type Building, type Floor, type Room, type LocationKind,
  type ManagedUser, type Faculty, type Department, type Organization, type OrganizationKind,
} from './admin.service'

export const adminQueries = {
  users: queryOptions({ queryKey: adminKeys.users, queryFn: ({ signal }) => listUsers(signal) }),
  universities: queryOptions({ queryKey: adminKeys.universities, queryFn: ({ signal }) => listUniversities(signal) }),
  faculties: queryOptions({ queryKey: adminKeys.allFaculties, queryFn: ({ signal }) => listAllFaculties(signal) }),
  departments: queryOptions({ queryKey: adminKeys.allDepartments, queryFn: ({ signal }) => listAllDepartments(signal) }),
  buildings: queryOptions({ queryKey: adminKeys.buildings, queryFn: ({ signal }) => listBuildings(signal) }),
  floors: queryOptions({ queryKey: adminKeys.floors, queryFn: ({ signal }) => listFloors(signal) }),
  rooms: queryOptions({ queryKey: adminKeys.rooms, queryFn: ({ signal }) => listRooms(signal) }),
  managerBuildings: (id: number) => queryOptions({ queryKey: adminKeys.managerBuildings(id), queryFn: ({ signal }) => listManagerBuildings(id, signal) }),
}

export function isManagerAccount(user: ManagedUser) {
  return user.type === 'Manager' || !!user.roles?.some((role) => role.name === 'MANAGER')
}

// Only active, correctly scoped managers can provide usable coverage.
export function activeManagers(users: ManagedUser[]) {
  return users.filter((user) => !!user.is_active && isManagerAccount(user) && managerUniversityId(user) !== null)
}

async function preloadManagerAssignments(client: QueryClient, users: ManagedUser[]) {
  const managers = activeManagers(users)
  // Existing API lists assignments per manager, not per building. Keep reads
  // deduplicated and bounded, using the same cache consumed by the editor.
  for (let i = 0; i < managers.length; i += 4) {
    if (!client.getQueryData(adminKeys.users)) return
    await Promise.allSettled(managers.slice(i, i + 4).map((manager) =>
      client.fetchQuery(adminQueries.managerBuildings(manager.id))))
  }
}

export function preloadAdmin(client: QueryClient) {
  return Promise.allSettled([
    client.fetchQuery(adminQueries.users).then((users) => preloadManagerAssignments(client, users)), client.fetchQuery(adminQueries.universities),
    client.fetchQuery(adminQueries.faculties), client.fetchQuery(adminQueries.departments),
    client.fetchQuery(adminQueries.buildings), client.fetchQuery(adminQueries.floors),
    client.fetchQuery(adminQueries.rooms),
  ])
}

// Explicit refresh only. Reload cached lists, then discover newly created managers.
export async function refreshAdmin(client: QueryClient) {
  await client.refetchQueries({ queryKey: ['admin'], type: 'all' }, { cancelRefetch: false })
  const users = client.getQueryData<ManagedUser[]>(adminKeys.users)
  if (users) await preloadManagerAssignments(client, users)
}

export function upsert<T extends { id: number }>(items: T[] | undefined, item: T): T[] | undefined {
  // Never present a partial list as a fully loaded one.
  if (!items) return undefined
  return items.some((old) => old.id === item.id)
    ? items.map((old) => old.id === item.id ? { ...old, ...item } : old)
    : [item, ...items]
}

export async function cacheUser(client: QueryClient, user: ManagedUser) {
  await client.cancelQueries({ queryKey: adminKeys.users, exact: true })
  client.setQueryData<ManagedUser[]>(adminKeys.users, (items) => upsert(items, user))
}

// The server clears leadership references and assignment pivots on successful deletion.
export async function removeCachedUser(client: QueryClient, id: number) {
  await Promise.all([
    client.cancelQueries({ queryKey: adminKeys.users, exact: true }),
    client.cancelQueries({ queryKey: adminKeys.allFaculties, exact: true }),
    client.cancelQueries({ queryKey: adminKeys.allDepartments, exact: true }),
    client.cancelQueries({ queryKey: adminKeys.managerBuildings(id), exact: true }),
  ])
  client.setQueryData<ManagedUser[]>(adminKeys.users, (items) => items?.filter((item) => item.id !== id))
  client.setQueryData<Faculty[]>(adminKeys.allFaculties, (items) =>
    items?.map((item) => item.admin?.id === id ? { ...item, admin: null } : item))
  client.setQueryData<Department[]>(adminKeys.allDepartments, (items) =>
    items?.map((item) => item.admin?.id === id ? { ...item, admin: null } : item))
  client.removeQueries({ queryKey: adminKeys.managerBuildings(id), exact: true })
}

export function organizationKey(kind: OrganizationKind) {
  return kind === 'university' ? adminKeys.universities : kind === 'faculty' ? adminKeys.allFaculties : adminKeys.allDepartments
}

export async function cacheOrganization(client: QueryClient, kind: OrganizationKind, item: Organization) {
  const key = organizationKey(kind)
  await client.cancelQueries({ queryKey: key, exact: true })
  client.setQueryData<Organization[]>(key, (items) => upsert(items, item))
}

export async function removeCachedOrganization(client: QueryClient, kind: OrganizationKind, id: number) {
  const key = organizationKey(kind)
  await client.cancelQueries({ queryKey: key, exact: true })
  client.setQueryData<Organization[]>(key, (items) => items?.filter((item) => item.id !== id))
}

export function scopeName(type: string, id: number | null, universities: Organization[], faculties: Faculty[], departments: Department[]) {
  const items = type === 'UNIVERSITY' ? universities : type === 'FACULTY' ? faculties : type === 'DEPARTMENT' ? departments : []
  return items.find((item) => item.id === id)?.name
}

// The backend registration creates role scopes, but does not populate the
// faculty/department admin_id. This is a role-coverage indicator, not an FK edit.
export function scopedLeaders(users: ManagedUser[], kind: OrganizationKind, id: number) {
  const role = kind === 'university' ? 'ADMIN' : kind === 'faculty' ? 'DEAN' : 'HEAD_OF_DEPARTMENT'
  return users.filter((user) => !!user.is_active && user.scopes?.some((scope) =>
    scope.role_name === role && scope.scope_type === kind.toUpperCase() && scope.scope_id === id))
}

export function matchesLocation(user: ManagedUser, universityId: number, facultyId: number, departmentId: number, faculties: Faculty[], departments: Department[]) {
  if (!universityId && !facultyId && !departmentId) return true
  return user.scopes?.some((scope) => {
    const department = scope.scope_type === 'DEPARTMENT' ? departments.find((d) => d.id === scope.scope_id) : undefined
    const faculty = faculties.find((f) => f.id === (scope.scope_type === 'FACULTY' ? scope.scope_id : department?.faculty?.id))
    const university = scope.scope_type === 'UNIVERSITY' ? scope.scope_id : faculty?.university?.id
    return (!universityId || university === universityId) &&
      (!facultyId || faculty?.id === facultyId) && (!departmentId || department?.id === departmentId)
  }) ?? false
}

export function locationKey(kind: LocationKind) {
  return kind === 'building' ? adminKeys.buildings : kind === 'floor' ? adminKeys.floors : adminKeys.rooms
}
export async function cacheLocation(client: QueryClient, kind: LocationKind, item: Building | Floor | Room) {
  const key = locationKey(kind)
  await client.cancelQueries({ queryKey: key, exact: true })
  client.setQueryData<(Building | Floor | Room)[]>(key, (items) => upsert(items, item))
  if (kind === 'building') {
    // Manager pickers also use cached building names.
    client.setQueriesData<Building[]>({ queryKey: ['admin', 'manager-buildings'] }, (items) =>
      items?.map((old) => old.id === item.id ? { ...old, ...(item as Building) } : old))
  }
}
export async function cacheFloorRooms(client: QueryClient, floor: Floor, rooms: Room[]) {
  await client.cancelQueries({ queryKey: adminKeys.rooms, exact: true })
  client.setQueryData<Room[]>(adminKeys.rooms, (items) => items && [
    ...items.filter((item) => item.floor?.id !== floor.id),
    ...rooms.map((item) => ({ ...item, floor: { id: floor.id, name: floor.name } })),
  ])
}
export async function removeCachedLocation(client: QueryClient, kind: LocationKind, id: number) {
  await Promise.all([adminKeys.buildings, adminKeys.floors, adminKeys.rooms].map(
    (queryKey) => client.cancelQueries({ queryKey, exact: true })))
  const floorIds = new Set(kind === 'building'
    ? (client.getQueryData<Floor[]>(adminKeys.floors) ?? []).filter((item) => item.building?.id === id).map((item) => item.id)
    : kind === 'floor' ? [id] : [])
  if (kind === 'building') {
    client.setQueryData<Building[]>(adminKeys.buildings, (items) => items?.filter((b) => b.id !== id))
    client.removeQueries({ queryKey: adminKeys.buildingDepartments(id), exact: true })
    client.setQueriesData<Building[]>({ queryKey: ['admin', 'manager-buildings'] }, (items) => items?.filter((b) => b.id !== id))
  }
  client.setQueryData<Floor[]>(adminKeys.floors, (items) => items?.filter((f) => !floorIds.has(f.id)))
  client.setQueryData<Room[]>(adminKeys.rooms, (items) => items?.filter((r) => !(kind === 'room' && r.id === id) && !floorIds.has(r.floor?.id ?? -1)))
}


export type ManagerAssignmentRead = { manager: ManagedUser; buildings?: Building[]; failed?: boolean }

export function buildingManagerCoverage(building: Building, assignments: ManagerAssignmentRead[]) {
  const relevant = assignments.filter(({ manager }) => managerUniversityId(manager) === building.university_id)
  const names = relevant.filter(({ buildings }) => buildings?.some((item) => item.id === building.id))
    .map(({ manager }) => manager.name).sort((a, b) => a.localeCompare(b))
  return { names, complete: relevant.every(({ buildings, failed }) => !!buildings && !failed) }
}
