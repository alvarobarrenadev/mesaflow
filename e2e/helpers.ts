import { type Page, expect } from '@playwright/test'

export const USERNAME = 'e2e_staff'
export const PASSWORD = process.env.E2E_STAFF_PASSWORD ?? 'E2e-Panel-2026!'

export async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Usuario', { exact: true }).fill(USERNAME)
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
