import type { AuthUser } from '@/features/auth/auth.service'

export function isSuperAdmin(user: AuthUser | null): boolean {
  return user?.roles?.some((role) => role.name === 'SUPER_ADMIN') ?? false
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
