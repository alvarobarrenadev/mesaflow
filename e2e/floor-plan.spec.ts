import { expect, test } from '@playwright/test'

import { login, nextWednesday } from './helpers'

test('floor plan: book a table at a chosen hour and see it reserved', async ({ page }) => {
  const customer = `Plano E2E ${Date.now()}`
  await login(page)
  await page.getByRole('link', { name: 'Plano de mesas', exact: true }).click()
  // The dashboard has the same date picker: wait until the navigation finishes.
  await expect(page.getByRole('heading', { level: 1, name: 'Plano de mesas' })).toBeVisible()
  await page.getByLabel('Fecha consultada').fill(nextWednesday())
  await page.getByLabel('Hora consultada').fill('22:00')
  await page.getByRole('button', { name: 'Terraza', exact: true }).click()
  await expect(page.getByLabel('Fecha consultada')).toHaveValue(nextWednesday())
  await expect(page.getByRole('button', { name: /^Mesa M/ })).toHaveCount(4)
  await page.getByRole('button', { name: 'Mesa M12 Disponible, 4 plazas' }).click()
  await page.getByRole('button', { name: 'Reservar esta mesa' }).click()

  const panel = page.getByRole('dialog', { name: 'Nueva reserva' })
  await expect(panel.getByLabel('Fecha')).toHaveValue(nextWednesday())
  await expect(panel.getByLabel('Hora')).toHaveValue('22:00')
  await expect(panel.getByLabel('Mesa', { exact: true }).locator('option:checked')).toContainText('M12')
  await panel.getByLabel('Nombre').fill(customer)
  await panel.getByLabel('Correo electrónico').fill('e2e@example.invalid')
  await panel.getByLabel('Teléfono').fill('600 000 001')
  await panel.getByRole('button', { name: 'Crear reserva' }).click()
  await expect(page.getByRole('dialog', { name: 'Detalle de la reserva' })).toBeVisible()
  await page.keyboard.press('Escape')

  await expect(page.getByRole('button', { name: 'Mesa M12 Reservada, 4 plazas' })).toBeVisible()
  await page.getByRole('button', { name: 'Todas', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Mesa M/ })).toHaveCount(12)
  await page.screenshot({ path: 'test-results/floor-desktop.png', fullPage: true })
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    await page.waitForTimeout(300) // Sidebar transition.
    await page.screenshot({ path: `test-results/floor-${width}.png`, fullPage: true })
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  }

  // The interval is half-open: free again exactly at the end.
  await page.getByLabel('Hora consultada').fill('23:30')
  await expect(page.getByText(/El restaurante está cerrado/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mesa M12 Disponible, 4 plazas' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reservar esta mesa' })).toHaveCount(0)

  await page
    .getByRole('complementary', { name: 'Detalle de la mesa' })
    .getByRole('button', { name: new RegExp(customer) })
    .click()
  await page.getByRole('button', { name: 'Cancelar reserva' }).click()
  await page.getByRole('button', { name: 'Sí, continuar' }).click()
  await expect(page.getByRole('dialog').getByText('Cancelada', { exact: true })).toBeVisible()
})
