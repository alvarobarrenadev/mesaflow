import { apiFetch, setCsrfToken } from './client'

export type Role = 'staff' | 'admin'

export interface User {
  id: number
  username: string
  first_name: string
  last_name: string
  email: string
  role: Role
}

export interface Credentials {
  username: string
  password: string
}

export function getMe(signal?: AbortSignal): Promise<User> {
  return apiFetch<User>('GET', '/api/auth/me/', { signal })
}

export async function login(credentials: Credentials): Promise<User> {
  const data = await apiFetch<{ user: User; csrf_token: string }>('POST', '/api/auth/login/', {
    body: credentials,
  })
  // Django rotates the CSRF token on login.
  setCsrfToken(data.csrf_token)
  return data.user
}

export function updateProfile(
  body: Pick<User, 'first_name' | 'last_name' | 'email'>,
): Promise<User> {
  return apiFetch<User>('PATCH', '/api/auth/me/', { body })
}

export async function logout(): Promise<void> {
  try {
    await apiFetch<void>('POST', '/api/auth/logout/')
  } finally {
    setCsrfToken(null)
  }
}
