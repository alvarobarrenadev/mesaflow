import { type Page, expect, test } from '@playwright/test'

import { ADMIN_USERNAME, login, nextWednesday, staffPost } from './helpers'

/** Far enough from the dates used by the other tests. */
function closureDate(): string {
  const date = new Date(`${nextWednesday()}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 56)
  return date.toISOString().slice(0, 10)
}

async function tableId(page: Page, code: string): Promise<number> {
  const tables: { id: number; code: string }[] = await (await page.request.get('/api/tables/')).json()
  return tables.find((table) => table.code === code)!.id
}

async function book(page: Page, date: string, code: string) {
  const response = await staffPost(page.request, '/api/bookings/', {
    date,
    time: '20:00',
    guests: 2,
    table_id: await tableId(page, code),
    customer_name: 'Configuración E2E',
    customer_email: 'config@example.invalid',
    customer_phone: '600000004',
  })
  expect(response.status()).toBe(201)
  return (await response.json()) as { id: number; reference: string }
}

test('table and closure changes are blocked by active bookings until resolved', async ({ page }) => {
  await login(page, ADMIN_USERNAME)
  const date = closureDate()
  const booking = await book(page, date, 'M11')

  await page.getByRole('link', { name: 'Horarios' }).click()
  await page.getByRole('button', { name: 'Añadir cierre' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nuevo cierre excepcional' })
  await dialog.getByLabel('Fecha').fill(date)
  await dialog.getByLabel('Motivo').fill('Cierre E2E')
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(dialog.getByRole('link', { name: booking.reference })).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByText('Cierre E2E')).toHaveCount(0)

  await page.getByRole('link', { name: 'Gestión de mesas' }).click()
  const row = page.getByRole('row', { name: /^M11/ })
  await row.getByRole('button', { name: 'Desactivar M11' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Desactivar' }).click()
  await expect(page.getByRole('alert')).toContainText('No se ha guardado ningún cambio')
  await expect(page.getByRole('alert')).toBeInViewport()
  await expect(row).toContainText('Activa')
  await page.screenshot({ path: 'test-results/admin-tables.png', fullPage: true })

  // The reference leads to the booking; once cancelled, both changes are accepted.
  await page.getByRole('link', { name: booking.reference }).click()
  await page.getByRole('button', { name: `Cancelar ${booking.reference}` }).click()
  await page.getByRole('button', { name: 'Sí, continuar' }).click()
  await expect(page.getByRole('dialog').getByText('Cancelada', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('link', { name: 'Gestión de mesas' }).click()
  await row.getByRole('button', { name: 'Desactivar M11' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Desactivar' }).click()
  await expect(row).toContainText('Desactivada')
  await page.getByRole('link', { name: 'Plano de mesas', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Mesa M11, 4 plazas, Desactivada' })).toBeVisible()
  await page.getByRole('link', { name: 'Gestión de mesas' }).click()
  await row.getByRole('button', { name: 'Activar M11' }).click()
  await expect(row.getByText('Activa', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Horarios' }).click()
  await page.getByRole('button', { name: 'Añadir cierre' }).click()
  await dialog.getByLabel('Fecha').fill(date)
  await dialog.getByLabel('Motivo').fill('Cierre E2E')
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Cierre E2E')).toBeVisible()
  await page.screenshot({ path: 'test-results/admin-hours.png', fullPage: true })
  const availability = await page.request.get(`/api/availability/?date=${date}&guests=2`)
  expect((await availability.json()).day_closed).toBe(true)
  await page.getByRole('button', { name: 'Eliminar cierre Cierre E2E' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click()
  await expect(page.getByText('Cierre E2E')).toHaveCount(0)
})

test('hours form saves, and reports the invalid service inline', async ({ page }) => {
  await login(page, ADMIN_USERNAME)
  await page.getByRole('link', { name: 'Horarios' }).click()
  const monday = page.getByRole('group', { name: 'Lunes' })
  await monday.getByRole('checkbox', { name: 'Comida' }).check()
  await monday.getByLabel('Cierre de comida').fill('13:30')
  await page.getByRole('button', { name: 'Guardar horarios' }).click()
  await expect(monday.getByText('El turno debe durar al menos 90 minutos.')).toBeVisible()
  await monday.getByLabel('Cierre de comida').fill('16:30')
  await monday.getByRole('checkbox', { name: 'Comida' }).uncheck()
  await page.getByRole('button', { name: 'Guardar horarios' }).click()
  await expect(page.getByText('Horarios guardados.')).toBeVisible()
})

test('admin edits the contact shown in the portal; staff can only read', async ({ page, browser }) => {
  await login(page, ADMIN_USERNAME)
  await page.getByRole('link', { name: 'Configuración' }).click()
  const phone = page.getByLabel('Teléfono del local')
  const original = await phone.inputValue()
  await phone.fill('911 222 333')
  await page.getByRole('button', { name: 'Guardar contacto' }).click()
  await expect(page.getByText(/Contacto guardado/)).toBeVisible()
  await page.screenshot({ path: 'test-results/admin-settings.png', fullPage: true })

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const staff = await context.newPage()
  await staff.goto('/')
  await expect(staff.getByText(/911 222 333/)).toBeVisible()
  await phone.fill(original)
  await page.getByRole('button', { name: 'Guardar contacto' }).click()
  await expect(page.getByText(/Contacto guardado/)).toBeVisible()

  await login(staff)
  for (const path of ['mesas', 'horarios', 'configuracion']) {
    await staff.goto(`/panel/${path}`)
    if (path === 'mesas') await expect(staff.getByRole('row', { name: /^M01/ })).toBeVisible()
    if (path === 'horarios') await expect(staff.getByLabel('Apertura de cena').first()).toBeDisabled()
    if (path === 'configuracion') await expect(staff.getByLabel('Dirección')).toBeDisabled()
    await staff.screenshot({ path: `test-results/staff-${path}-390.png`, fullPage: true })
    await expect(
      staff.getByRole('button', { name: /Nueva mesa|Guardar horarios|Guardar contacto|Añadir/ }),
    ).toHaveCount(0)
    const overflow = await staff.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  }
  await staff.getByLabel('Nombre', { exact: true }).fill('Elena')
  await staff.getByRole('button', { name: 'Guardar perfil' }).click()
  await expect(staff.getByText('Perfil guardado.')).toBeVisible()
  await context.close()
})
