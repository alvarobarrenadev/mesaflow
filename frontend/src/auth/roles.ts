import type { Role, User } from '../api/auth'

export const ROLE_LABELS: Record<Role, string> = {
  staff: 'Personal de sala',
  admin: 'Administración',
}

export function displayName(user: User): string {
  const full = `${user.first_name} ${user.last_name}`.trim()
  return full || user.username
}

export function initials(user: User): string {
  const parts = [user.first_name, user.last_name].filter(Boolean)
  const source = parts.length > 0 ? parts : [user.username]
  return source
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase()
}
