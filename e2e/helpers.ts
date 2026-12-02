import { type APIRequestContext, type Page, expect } from '@playwright/test'

export const USERNAME = 'e2e_staff'
export const PASSWORD = process.env.E2E_STAFF_PASSWORD ?? 'E2e-Panel-2026!'

export const ADMIN_USERNAME = 'e2e_admin'

export async function login(page: Page, username = USERNAME) {
  await page.goto('/login')
  await page.getByLabel('Usuario', { exact: true }).fill(username)
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page).toHaveURL(/\/panel$/)
}

/** First Wednesday at least a week ahead: open, and independent of the current time. */
export function nextWednesday(): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + 7)
  while (date.getUTCDay() !== 3) date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

/** Authenticated write with the session of the given context. */
export async function staffPost(request: APIRequestContext, path: string, data: object) {
  const { csrf_token } = await (await request.get('/api/auth/csrf/')).json()
  return request.post(path, {
    data,
    headers: { 'X-CSRFToken': csrf_token, 'Idempotency-Key': crypto.randomUUID() },
  })
}
