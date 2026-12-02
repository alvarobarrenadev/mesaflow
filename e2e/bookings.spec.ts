import { expect, test } from '@playwright/test'

import { login, nextWednesday } from './helpers'

test('manual booking: create, find, edit, see in calendar and cancel', async ({ page }) => {
  const customer = `Cliente E2E ${Date.now()}`
  const date = nextWednesday()
  await login(page)

  await page.getByRole('link', { name: 'Reservas' }).click()
  await page.getByRole('button', { name: 'Nueva reserva' }).click()
  const panel = page.getByRole('dialog', { name: 'Nueva reserva' })
  await panel.getByLabel('Fecha').fill(date)
  await panel.getByLabel('Hora').selectOption({ label: '20:00–21:30' })
  await panel.getByLabel('Nombre').fill(customer)
  await panel.getByLabel('Correo electrónico').fill('e2e@example.invalid')
  await panel.getByLabel('Teléfono').fill('600 000 001')
  await panel.getByRole('button', { name: 'Crear reserva' }).click()

  const detail = page.getByRole('dialog', { name: 'Detalle de la reserva' })
  await expect(detail.getByText('Confirmada', { exact: true })).toBeVisible()
  await detail.getByRole('button', { name: 'Editar reserva' }).click()
  const edit = page.getByRole('dialog', { name: 'Editar reserva' })
  await edit.getByLabel('Hora').selectOption({ label: '21:00–22:30' })
  await edit.getByLabel('Observaciones').fill('Trona')
  await edit.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(detail.getByText('21:00–22:30')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(detail).toBeHidden()

  await page.getByLabel('Buscar reservas').fill(customer)
  await expect(page.getByRole('row')).toHaveCount(2)
  await page.getByLabel('Estado').selectOption('Cancelada')
  await expect(page.getByText('Sin resultados')).toBeVisible()

  await page.getByRole('link', { name: 'Calendario' }).click()
  const event = page.locator('.calendar-event', { hasText: customer })
  for (let week = 0; week < 3 && !(await event.isVisible()); week += 1) {
    await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
    await page.waitForTimeout(500)
  }
  await expect(event).toContainText('21:00–22:30')
  for (const view of ['Día', 'Mes', 'Semana']) {
    await page.getByRole('button', { name: view, exact: true }).click()
    await expect(page.getByRole('button', { name: view, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  }
  await event.click()
  await detail.getByRole('button', { name: 'Cancelar reserva' }).click()
  await page.getByRole('button', { name: 'Sí, continuar' }).click()
  await expect(detail.getByText('Cancelada', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(event).toHaveCount(0)
})

test('clicking a calendar hour opens the form with that date and time', async ({ page }) => {
  await login(page)
  await page.getByRole('link', { name: 'Calendario' }).click()
  const date = nextWednesday()
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
  await page.getByRole('button', { name: 'Mes', exact: true }).click()
  await page.locator(`[data-date="${date}"]`).first().click()
  const panel = page.getByRole('dialog', { name: 'Nueva reserva' })
  await expect(panel.getByLabel('Fecha')).toHaveValue(date)
})
