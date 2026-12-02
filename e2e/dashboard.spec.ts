import { expect, test } from '@playwright/test'

import { login, nextWednesday, staffPost } from './helpers'

test('dashboard and floor plan agree and refresh after changes', async ({ page }) => {
  const date = nextWednesday()
  const customer = `Dashboard E2E ${Date.now()}`
  await login(page)
  const cards = page.getByRole('list', { name: 'Indicadores' })
  const card = (name: string) => cards.getByRole('listitem').filter({ hasText: name }).locator('strong')
  await page.getByLabel('Fecha consultada').fill(date)
  await page.getByLabel('Hora consultada').fill('22:00')
  await expect(card('Mesas disponibles')).toHaveText('12 de 12')
  await expect(card('Ocupación')).toHaveText('0 %')
  const before = Number(await card('Reservas del día').textContent())

  const created = await staffPost(page.request, '/api/bookings/', {
    date,
    time: '22:00',
    guests: 3,
    customer_name: customer,
    customer_email: 'dashboard@example.invalid',
    customer_phone: '600000005',
  })
  expect(created.status()).toBe(201)
  await page.getByLabel('Hora consultada').fill('22:01')
  await expect(card('Reservas del día')).toHaveText(String(before + 1))
  await expect(card('Mesas disponibles')).toHaveText('11 de 12')
  await expect(card('Ocupación')).toHaveText('8 %')
  await page.getByText('Ver datos en tabla').click()
  await expect(page.getByRole('row', { name: /^22:00/ })).toContainText('1')
  await page.getByText('Ver datos en tabla').click()
  await page.screenshot({ path: 'test-results/dashboard-desktop.png', fullPage: true })
  for (const width of [768, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await page.waitForTimeout(300)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  }
  await page.screenshot({ path: 'test-results/dashboard-390.png', fullPage: true })
  await page.setViewportSize({ width: 1280, height: 800 })

  // Cancelling from the dashboard refreshes every figure.
  await page
    .getByRole('region', { name: 'Próximas reservas' })
    .getByRole('button', { name: new RegExp(customer) })
    .click()
  await page.getByRole('button', { name: 'Cancelar reserva' }).click()
  await page.getByRole('button', { name: 'Sí, continuar' }).click()
  await expect(page.getByRole('dialog').getByText('Cancelada', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card('Mesas disponibles')).toHaveText('12 de 12')
  await page.getByRole('link', { name: 'Ver plano de mesas' }).click()
  await expect(page).toHaveURL(/\/panel\/plano$/)
})
