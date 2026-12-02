// e2e/ has no node_modules of its own; only @playwright/test is resolved by the runner.
import AxeBuilder from '../frontend/node_modules/@axe-core/playwright'
import { type Page, expect, test } from '@playwright/test'

import { ADMIN_USERNAME, login } from './helpers'

const PANEL = [
  ['', 'Dashboard'],
  ['/calendario', 'Calendario'],
  ['/reservas', 'Reservas'],
  ['/plano', 'Plano de mesas'],
  ['/mesas', 'Gestión de mesas'],
  ['/horarios', 'Horarios'],
  ['/configuracion', 'Configuración'],
]
// 640 px is a 1280 px window at 200 % zoom.
const WIDTHS = [390, 640, 768, 1440]

/** Content that overflows hidden by the body still counts as clipped. */
async function expectNoClipping(page: Page, label: string) {
  const clipped = await page.evaluate(() => {
    const scrolls = (element: Element | null): boolean =>
      element !== null &&
      (['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(element).overflowX) &&
      element !== document.body &&
      element !== document.documentElement
        ? true
        : scrolls(element.parentElement))
    return [...document.querySelectorAll('main *, header *, footer *')]
      .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1)
      .filter((element) => !scrolls(element.parentElement) && !scrolls(element))
      .map((element) => `${element.tagName}.${element.className}`)
      .slice(0, 5)
  })
  expect(clipped, label).toEqual([])
}

async function expectAccessible(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const summary = violations.map(
    ({ id, nodes }) => `${id}: ${nodes.slice(0, 3).map((node) => node.target.join(' ')).join(' | ')}`,
  )
  expect.soft(summary, label).toEqual([])
}

test('every page fits 390, 768 and 1440 px, passes axe and respects the CSP', async ({ page }) => {
  test.setTimeout(120_000)
  const problems: string[] = []
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))

  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
  for (const path of ['/', '/login']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      await expectNoClipping(page, `${path} ${width}`)
    }
    await expectAccessible(page, path)
  }

  await login(page, ADMIN_USERNAME)
  for (const [path, title] of PANEL) {
    await page.goto(`/panel${path}`)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await page.waitForLoadState('networkidle')
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(250)
      await expectNoClipping(page, `${path} ${width}`)
      if (width === 390 || width === 1440) await expectAccessible(page, `${path} ${width}`)
    }
  }
  await page.getByRole('button', { name: 'Nueva reserva' }).click()
  await page.waitForLoadState('networkidle')
  await expectAccessible(page, 'booking form')
  expect(problems).toEqual([])
})

test('an empty calendar scrolls with the keyboard', async ({ page }) => {
  await login(page)
  await page.route(/\/api\/bookings\/calendar\//, (route) =>
    route.fulfill({ json: { events: [], closed_periods: [] } }),
  )
  await page.goto('/panel/calendario')
  const row = page.locator('.calendar [role="row"][tabindex="0"]')
  await expect(row).toBeVisible()
  const top = async () => (await row.boundingBox())!.y
  // Focusing also moves the page: measure once it settles.
  await row.focus()
  await page.waitForTimeout(500)
  const before = await top()
  await page.keyboard.press('ArrowUp')
  await expect.poll(top).toBeGreaterThan(before)
})

test('booking form works with the keyboard and protects unsaved changes', async ({ page }) => {
  await login(page)
  const trigger = page.getByRole('button', { name: 'Nueva reserva' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Nueva reserva' })
  await expect(dialog).toBeVisible()
  // A modal dialog keeps the focus inside.
  for (let step = 0; step < 25; step += 1) {
    await page.keyboard.press('Tab')
    const outside = await page.evaluate(
      () => document.activeElement !== document.body && !document.activeElement?.closest('dialog'),
    )
    expect(outside).toBe(false)
  }
  await dialog.getByLabel('Nombre').fill('Teclado')
  // Outside the panel: unsaved changes are still protected.
  await page.mouse.click(100, 300)
  await page.getByRole('button', { name: 'Seguir editando' }).press('Enter')
  await expect(dialog.getByLabel('Nombre')).toHaveValue('Teclado')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Descartar' }).press('Enter')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})
