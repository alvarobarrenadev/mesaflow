import { expect, test } from '@playwright/test'

const USERNAME = 'e2e_staff'
const PASSWORD = process.env.E2E_STAFF_PASSWORD ?? 'E2e-Panel-2026!'

test('private route requires login; session survives reload; logout invalidates it', async ({
  page,
}) => {
  await page.goto('/panel')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Acceder al panel' })).toBeVisible()

  await page.getByLabel('Usuario', { exact: true }).fill(USERNAME)
  await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page.getByRole('alert')).toHaveText('Usuario o contraseña incorrectos.')

  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page).toHaveURL(/\/panel$/)
  await expect(page.getByRole('heading', { name: 'Hola, Elena Marín' })).toBeVisible()

  const cookies = await page.context().cookies()
  const session = cookies.find((cookie) => cookie.name === 'sessionid')
  expect(session?.httpOnly).toBe(true)
  expect(session?.sameSite).toBe('Lax')

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()

  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page).toHaveURL(/\/login$/)

  await page.goto('/panel')
  await expect(page).toHaveURL(/\/login$/)
  const me = await page.request.get('/api/auth/me/')
  expect(me.status()).toBe(403)
  expect((await me.json()).code).toBe('not_authenticated')
})

test('login without CSRF token is rejected by the API', async ({ request }) => {
  const response = await request.post('/api/auth/login/', {
    data: { username: USERNAME, password: PASSWORD },
  })
  expect(response.status()).toBe(403)
  expect((await response.json()).code).toBe('csrf_failed')
})

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('sidebar is off-canvas and closes with Escape', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Usuario', { exact: true }).fill(USERNAME)
    await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()

    const sidebar = page.getByRole('complementary', { name: 'Menú principal' })
    await expect(sidebar).toBeHidden()
    await page.getByRole('button', { name: 'Abrir menú' }).click()
    await expect(sidebar).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sidebar).toBeHidden()
    await expect(page.getByRole('button', { name: 'Abrir menú' })).toBeFocused()
  })
})
