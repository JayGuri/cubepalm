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
  for (const path of ['/', '/learn', '/how', '/settings', '/stats', '/record', '/privacy', '/play/mirror']) {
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

test('each address answers with its own title and picture, before any script runs', async ({ request }) => {
  const read = async (path: string) => {
    const response = await request.get(path)
    const html = await response.text()
    const meta = (name: string) => new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(html)?.[1]
    return { status: response.status(), title: /<title>(.*?)<\/title>/.exec(html)?.[1], share: meta('og:title'), image: meta('og:image'), robots: meta('robots') }
  }
  const seen = new Set<string | undefined>()
  for (const path of ['/', '/learn', '/learn/cross', '/play/cube3', '/play/mirror', '/how', '/privacy']) {
    const page = await read(path)
    expect(page.status, path).toBe(200)
    expect(page.robots, path).toBeUndefined()
    seen.add(page.share)
    const picture = await request.get(new URL(page.image!).pathname)
    expect(picture.headers()['content-type'], path).toContain('image/png')
  }
  expect(seen.size).toBe(7)
  for (const path of ['/nope', '/play/nope', '/learn/nope', '/assets/gone.js', '/learn.html']) {
    const page = await read(path)
    expect(page.status, path).toBe(404)
    expect(page.robots, path).toBe('noindex')
  }
})

test('an unknown address shows the not-found page, and security.txt is a file, not a page', async ({ page, request }) => {
  await page.goto('/nope')
  await expect(page.getByTestId('not-found')).toBeVisible()
  const contact = await (await request.get('/.well-known/security.txt')).text()
  expect(contact).toContain('Contact: https://github.com/JayGuri/cubepalm/security')
  // It is meant to be renewed before it runs out. This is the reminder.
  expect(new Date(/Expires: (.*)/.exec(contact)![1]).getTime()).toBeGreaterThan(Date.now())
})
