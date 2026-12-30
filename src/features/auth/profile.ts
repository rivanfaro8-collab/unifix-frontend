import type { AuthUser } from './auth.service'

export function getUniversityNames(user: AuthUser | null): string[] {
  return [...new Set((user?.scopes ?? []).flatMap((entry) => {
    const scope = entry.scope
    const name = entry.scope_type === 'UNIVERSITY' ? scope?.name : entry.scope_type === 'FACULTY' ? scope?.university?.name : scope?.faculty?.university?.name
    return name ? [name] : []
  }))]
}

export function getRoleNames(user: AuthUser | null): string[] {
  return user?.roles?.map((role) => role.name) ?? []
}
