/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test'

// The built site, served with the security headers from vercel.json. The other
// specs drive the dev server, which sends none, so only this one can notice a
// header that blocks something the app needs.
test.use({
  baseURL: 'http://localhost:4173',
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['camera'],
})
test.setTimeout(180_000)

function problems(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (e) => seen.push(e.message))
  page.on('console', (m) => {
    if (/Content Security Policy|violates the following|Permissions policy/i.test(m.text())) seen.push(m.text())
  })
  return seen
}

test('every page works under the live security headers', async ({ page }) => {
  const seen = problems(page)
  const response = await page.goto('/')
  expect(response!.headers()['content-security-policy']).toContain("script-src 'self'")
  for (const path of ['/', '/learn', '/how', '/settings', '/stats', '/record', '/play/mirror']) {
    await page.goto(path)
    await expect(page.locator('h1').first()).toBeAttached()
    await page.waitForTimeout(500)
  }
  expect(seen).toEqual([])
})

test('the solver and hand tracking both run in their workers under those headers', async ({ page }) => {
  const seen = problems(page)
  await page.goto('/play/cube3?scramble=R_U_F')
  await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('solved-status')).not.toHaveText('Solved')
  await page.getByRole('button', { name: 'Solve for me' }).click()
  await expect(page.getByTestId('solved-status')).toHaveText('Solved', { timeout: 90_000 })

  await page.getByTestId('input-mode-hands').click()
  await expect(page.getByTestId('camera-panel')).toHaveAttribute('data-tracker', /worker/, { timeout: 90_000 })
  expect(seen).toEqual([])
})

test('once visited, it opens with no network, fonts and all', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  // Reloaded so the service worker is the one answering, then cut off.
  await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
  await context.setOffline(true)
  await page.goto('/play/cube3')
  await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
  await page.keyboard.press('r')
  await expect(page.getByTestId('solved-status')).not.toHaveText('Solved')
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].map((f) => f.status)
  })
  expect(fonts).toContain('loaded')
  expect(fonts).not.toContain('error')
})
