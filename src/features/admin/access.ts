import type { AuthUser } from '@/features/auth/auth.service'

export function isSuperAdmin(user: AuthUser | null): boolean {
  return user?.roles?.some((role) => role.name === 'SUPER_ADMIN') ?? false
}

export function universityAdminId(user: AuthUser | null): number | null {
  if (!user?.is_active || !['Admin', 'University Admin'].includes(user.type) ||
      user.roles?.length !== 1 || user.roles[0].name !== 'ADMIN') return null
  const ids = [...new Set((user.scopes ?? []).filter((scope) =>
    scope.role?.name === 'ADMIN' && scope.scope_type === 'UNIVERSITY' &&
    typeof scope.scope_id === 'number' && scope.scope_id > 0).map((scope) => scope.scope_id))]
  return ids.length === 1 ? ids[0] : null
}

export function canAccessAdmin(user: AuthUser | null): boolean {
  return isSuperAdmin(user) || universityAdminId(user) !== null
}

export const ACCOUNT_TYPES = [
  { type: 'Student', role: 'USER', scope: 'DEPARTMENT' },
  { type: 'Teacher', role: 'USER', scope: 'DEPARTMENT' },
  { type: 'Technician', role: 'TECHNICIAN', scope: 'UNIVERSITY' },
  // Match the latest backend seeder; building assignments are independent of the scope.
  { type: 'Manager', role: 'MANAGER', scope: 'UNIVERSITY' },
  { type: 'Head of Department', role: 'HEAD_OF_DEPARTMENT', scope: 'DEPARTMENT' },
  { type: 'Dean', role: 'DEAN', scope: 'FACULTY' },
  { type: 'University Admin', role: 'ADMIN', scope: 'UNIVERSITY' },
] as const

export type AccountType = (typeof ACCOUNT_TYPES)[number]['type']
export type ScopeType = (typeof ACCOUNT_TYPES)[number]['scope']

// Keep the API role identifier ADMIN unchanged; only normalize the display label.
export function displayAccountType(user: Pick<AuthUser, 'type' | 'roles'>): string {
  return user.type === 'Admin' || user.roles?.some((role) => role.name === 'ADMIN') ? 'University Admin' : user.type
}
