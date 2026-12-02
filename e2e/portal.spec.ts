import { type APIRequestContext, type Page, expect, test } from '@playwright/test'

import { login, nextWednesday } from './helpers'

async function chooseSchedule(page: Page, date: string, time: string) {
  await page.getByLabel('Fecha').fill(date)
  await page.getByRole('button', { name: time, exact: true }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
}

async function fillContact(page: Page, customer: string) {
  await page.getByLabel('Nombre completo').fill(customer)
  await page.getByLabel('Correo electrónico').fill('portal@example.invalid')
  await page.getByLabel('Teléfono').fill('600 000 002')
}

async function staffPost(request: APIRequestContext, path: string, data: object) {
  const { csrf_token } = await (await request.get('/api/auth/csrf/')).json()
  return request.post(path, {
    data,
    headers: { 'X-CSRFToken': csrf_token, 'Idempotency-Key': crypto.randomUUID() },
  })
}

test('public booking without account appears in the panel', async ({ page }) => {
  const customer = `Portal E2E ${Date.now()}`
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByText('Calle Mayor 14, Madrid')).toBeVisible()
  await chooseSchedule(page, nextWednesday(), '13:30')
  await page.screenshot({ path: 'test-results/portal-contact.png', fullPage: true })
  await fillContact(page, customer)
  await page.getByRole('button', { name: 'Confirmar reserva' }).dblclick()
  await expect(page.getByRole('heading', { name: 'Reserva confirmada' })).toBeVisible()
  await page.screenshot({ path: 'test-results/portal-done.png', fullPage: true })
  const reference = (await page.getByText(/^RES-\w{12}$/).textContent()) ?? ''
  await expect(page).toHaveURL(/\/$/)
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))
  expect(stored).not.toContain(customer)
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBe(0)

  // Reloading never recovers personal data.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Reserva tu mesa' })).toBeVisible()
  await expect(page.getByText(reference)).toHaveCount(0)

  await page.setViewportSize({ width: 1280, height: 800 })
  await login(page)
  await page.getByRole('link', { name: 'Reservas' }).click()
  await page.getByLabel('Buscar reservas').fill(customer)
  await expect(page.getByRole('row')).toHaveCount(2)
  const row = page.getByRole('row', { name: new RegExp(reference) })
  await expect(row).toContainText('Online')
  await expect(row).toContainText('Confirmada')
  await row.getByRole('button', { name: /^Cancelar/ }).click()
  await page.getByRole('button', { name: 'Sí, continuar' }).click()
  await expect(page.getByRole('dialog').getByText('Cancelada', { exact: true })).toBeVisible()
})

test('someone takes the last table between choosing and confirming', async ({ page, browser }) => {
  const date = nextWednesday()
  const staff = await (await browser.newContext()).newPage()
  await login(staff)
  const request = staff.request
  const taken: number[] = []
  try {
    await page.goto('/reservar')
    const add = page.getByRole('button', { name: 'Añadir un comensal' })
    for (let guests = 2; guests < 6; guests += 1) await add.click()
    await chooseSchedule(page, date, '15:00')
    await fillContact(page, 'Conflicto E2E')

    // Only two tables seat 6: fill them until the API reports a conflict.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await staffPost(request, '/api/bookings/', {
        date,
        time: '15:00',
        guests: 6,
        customer_name: 'Relleno E2E',
        customer_email: 'relleno@example.invalid',
        customer_phone: '600000003',
      })
      if (response.status() === 409) break
      expect(response.status()).toBe(201)
      taken.push((await response.json()).id)
    }
    expect(taken.length).toBeGreaterThan(0)

    await page.getByRole('button', { name: 'Confirmar reserva' }).click()
    await expect(page.getByText(/Justo acaban de reservar esa hora/)).toBeVisible()
    await expect(page.getByRole('button', { name: /^15:00/ })).toBeDisabled()
    await page.screenshot({ path: 'test-results/portal-conflict.png', fullPage: true })
    await page.getByRole('button', { name: '20:00', exact: true }).click()
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByLabel('Nombre completo')).toHaveValue('Conflicto E2E')
  } finally {
    for (const id of taken) await staffPost(request, `/api/bookings/${id}/cancel/`, { version: 1 })
    await staff.context().close()
  }
})
