import { expect, test } from '@playwright/test'

import { login, nextWednesday } from './helpers'

test('manual booking: create, find, edit, see in calendar and cancel', async ({ page }) => {
  const customer = `Cliente E2E ${Date.now()}`
  const date = nextWednesday()
  await login(page)

  await page.getByRole('link', { name: 'Reservas', exact: true }).click()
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
  await detail.getByRole('heading', { name: 'Detalle de la reserva' }).click()
  await expect(detail).toBeVisible()
  await page.mouse.click(100, 300)
  await expect(detail).toBeHidden()

  await page.getByLabel('Buscar reservas').fill(customer)
  await expect(page.getByRole('row')).toHaveCount(2)
  await page.getByLabel('Estado').selectOption('Cancelada')
  await expect(page.getByText('Sin resultados')).toBeVisible()

  await page.getByRole('link', { name: 'Calendario', exact: true }).click()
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
  await page.getByRole('link', { name: 'Calendario', exact: true }).click()
  const date = nextWednesday()
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
  await page.getByRole('button', { name: 'Mes', exact: true }).click()
  await page.locator(`[data-date="${date}"]`).first().click()
  const panel = page.getByRole('dialog', { name: 'Nueva reserva' })
  await expect(panel.getByLabel('Fecha')).toHaveValue(date)
})

test('weekly series: preview, atomic creation and conflict on a repeated date', async ({ page }) => {
  const customer = `Serie E2E ${Date.now()}`
  await login(page)
  const panel = page.getByRole('dialog', { name: 'Nueva reserva' })
  const detail = page.getByRole('dialog', { name: 'Detalle de la reserva' })
  const dates = panel.getByRole('list', { name: 'Fechas de la serie' }).getByRole('listitem')

  const fill = async () => {
    await page.getByRole('button', { name: 'Nueva reserva' }).click()
    await panel.getByLabel('Fecha').fill(nextWednesday())
    await panel.getByLabel('Hora').selectOption({ label: '13:00–14:30' })
    await panel.getByLabel('Reserva recurrente (semanal)').check()
    await panel.getByLabel('Número de reservas').selectOption('3')
  }

  await fill()
  await expect(dates).toHaveCount(3)
  await expect(panel.getByText(/No disponible/)).toHaveCount(0)
  // Fix the table so that the second attempt collides.
  const table = panel.getByLabel('Mesa', { exact: true })
  const option = await table.locator('option').nth(1).getAttribute('value')
  await table.selectOption(option)
  await panel.getByLabel('Nombre').fill(customer)
  await panel.getByLabel('Correo electrónico').fill('e2e@example.invalid')
  await panel.getByLabel('Teléfono').fill('600 000 001')
  await panel.getByRole('button', { name: 'Confirmar serie' }).click()
  await expect(detail.getByText('Serie semanal · 1 de 3')).toBeVisible()
  await expect(detail.getByRole('status').first()).toContainText(/Serie SER-\w{12} creada: RES-/)

  // Cancelling the first date frees only that one: the others still collide.
  await detail.getByRole('button', { name: 'Cancelar reserva' }).click()
  await page.getByRole('button', { name: 'Sí, continuar' }).click()
  await expect(detail.getByText('Cancelada', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  await fill()
  await table.selectOption(option)
  await expect(panel.getByText('No disponible: mesa ocupada')).toHaveCount(2)
  await expect(panel.getByRole('button', { name: 'Confirmar serie' })).toBeDisabled()
  await page.screenshot({ path: 'test-results/series-conflict.png' })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Descartar' }).click()

  // Leave the shared database free for the next run.
  await page.getByRole('link', { name: 'Reservas', exact: true }).click()
  await page.getByLabel('Buscar reservas').fill(customer)
  await expect(page.getByRole('row')).toHaveCount(4)
  await page.screenshot({ path: 'test-results/series-list.png' })
  const pending = page.getByRole('button', { name: /^Cancelar RES-/, disabled: false })
  for (const left of [1, 0]) {
    await pending.first().click()
    await page.getByRole('button', { name: 'Sí, continuar' }).click()
    await expect(detail.getByText('Cancelada', { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(pending).toHaveCount(left)
  }
})
