import type { AuthUser } from '@/features/auth/auth.service'

const reportingRoles: Record<string, [string, string]> = {
  Admin: ['ADMIN', 'UNIVERSITY'],
  'University Admin': ['ADMIN', 'UNIVERSITY'],
  Manager: ['MANAGER', 'UNIVERSITY'],
  Dean: ['DEAN', 'FACULTY'],
  'Head of Department': ['HEAD_OF_DEPARTMENT', 'DEPARTMENT'],
  Student: ['USER', 'DEPARTMENT'],
  Teacher: ['USER', 'DEPARTMENT'],
}

export function reportUniversity(user: AuthUser | null): { id: number; name: string | null } | null {
  if (!user?.is_active || user.roles?.length !== 1) return null
  const expected = reportingRoles[user.type]
  if (!expected || user.roles[0].name !== expected[0]) return null
  const scopes = (user.scopes ?? []).filter((s) => s.role?.name === expected[0])
  if (!scopes.length) return null
  const universities = scopes.map((s) => {
    if (s.scope_type !== expected[1] || !s.scope_id) return null
    if (s.scope_type === 'UNIVERSITY') return { id: s.scope_id, name: s.scope?.name ?? null }
    return s.scope_type === 'FACULTY' ? s.scope?.university : s.scope?.faculty?.university
  })
  const first = universities[0]
  if (!first?.id || universities.some((u) => !u?.id || u.id !== first.id)) return null
  return { id: first.id, name: first.name }
}

export function canSubmitReport(user: AuthUser | null): boolean {
  return reportUniversity(user) !== null
}
