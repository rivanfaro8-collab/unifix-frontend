import { queryOptions, type QueryClient } from '@tanstack/react-query'
import {
  adminKeys, listUsers, listUniversities, listAllFaculties, listAllDepartments, listBuildings,
  type ManagedUser, type Faculty, type Department, type Organization, type OrganizationKind,
} from './admin.service'

export const adminQueries = {
  users: queryOptions({ queryKey: adminKeys.users, queryFn: ({ signal }) => listUsers(signal) }),
  universities: queryOptions({ queryKey: adminKeys.universities, queryFn: ({ signal }) => listUniversities(signal) }),
  faculties: queryOptions({ queryKey: adminKeys.allFaculties, queryFn: ({ signal }) => listAllFaculties(signal) }),
  departments: queryOptions({ queryKey: adminKeys.allDepartments, queryFn: ({ signal }) => listAllDepartments(signal) }),
  buildings: queryOptions({ queryKey: adminKeys.buildings, queryFn: ({ signal }) => listBuildings(signal) }),
}

export function preloadAdmin(client: QueryClient) {
  return Promise.allSettled([
    client.fetchQuery(adminQueries.users), client.fetchQuery(adminQueries.universities),
    client.fetchQuery(adminQueries.faculties), client.fetchQuery(adminQueries.departments),
    client.fetchQuery(adminQueries.buildings),
  ])
}

// Explicit refresh only. Cached manager assignments are refreshed too, without
// querying every manager whose details have never been opened.
export async function refreshAdmin(client: QueryClient) {
  await client.refetchQueries({ queryKey: ['admin'], type: 'all' }, { cancelRefetch: false })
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
