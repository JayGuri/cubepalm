/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test'

// What a hostile link, tampered storage or someone mashing everything can do to the site: nothing.

function crashes(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (e) => seen.push(e.message))
  return seen
}

/** The page drew itself, and not the "something went wrong" screen. */
async function standing(page: Page, what: string) {
  await expect(page.locator('main').first(), what).toBeVisible()
  await expect(page.getByTestId('screen-error'), what).toHaveCount(0)
}

const HOSTILE_ADDRESSES = [
  '/#%',
  '/learn#%E0%A4%A',
  '/play/__proto__',
  '/play/constructor',
  '/play/<script>alert(1)</script>',
  '/learn/constructor',
  '/learn/..%2f..%2fetc%2fpasswd',
  '/play/cube3?scramble=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E',
  '/play/cube3?scramble=' + 'R_'.repeat(3000),
  '/play/cube3?scramble=&scramble=R&__proto__[x]=1',
  '/play/mirror?scramble=javascript:alert(1)#%',
]

test('a hostile address never crashes a page or runs anything', async ({ page }) => {
  const seen = crashes(page)
  let ran = false
  page.on('dialog', (d) => {
    ran = true
    void d.dismiss()
  })
  for (const address of HOSTILE_ADDRESSES) {
    await page.goto(address)
    await standing(page, address)
    await page.waitForTimeout(300)
  }
  // A broken fragment is read when a link inside the site is followed, too.
  await page.goto('/')
  await page.evaluate(() => {
    history.pushState({}, '', '/learn#%')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await standing(page, 'in-app #%')
  const link = page.locator('a[href="/settings"][data-discover]:visible').first()
  await link.evaluate((a) => ((a as HTMLAnchorElement).href = '/settings#%'))
  await link.click()
  await standing(page, 'a link to #%')
  expect(seen).toEqual([])
  expect(ran).toBe(false)
})

test('a link cannot put its own words on the page', async ({ page }) => {
  await page.goto('/Your-account-is-locked-call-555-0100')
  await expect(page.getByTestId('not-found')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('555-0100')
  await page.goto('/play/cube3?scramble=Your.account.is.locked.call.555.0100')
  await expect(page.getByText('The scramble in that link could not be read.')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('555')
})

const KEYS = ['settings.v1', 'academy.v1', 'best.v1', 'tips.v1', 'recentScrambles.v1', 'attempt.v1', 'usage.v1']
const turn = { k: 'turn', at: 1e308, m: 'keys', gap: 1e308, g: 'off' }
const solve = { k: 'solve', at: 1e308, ms: 1e308, moves: 1e308, m: 'keys', help: false, ranked: true, p: 'cube3' }
const attempt = { moves: ['R', 'U'], startLength: 1, scrambleLength: 1e300, scrambleText: 'x'.repeat(5000), ranked: true, assisted: false, elapsedMs: 1e308 }
const POISON: [string, string][] = [
  ['not JSON', '{{{'],
  ['null', 'null'],
  ['a number', '1e999'],
  ['a list of junk', '[null,1,"x",{"__proto__":{"x":1}}]'],
  ['impossible solves', JSON.stringify([solve, solve, turn, turn, turn, turn, turn, turn])],
  ['impossible results', JSON.stringify({ cube3: { ...attempt, timeMs: -1e308, moves: ['R', 'U'] }, mirror: attempt })],
]

test('tampered storage never breaks a page', async ({ browser }) => {
  for (const [what, value] of POISON) {
    const context = await browser.newContext()
    await context.addInitScript(([keys, v]) => (keys as string[]).forEach((k) => localStorage.setItem(`cubepalm.${k}`, v as string)), [KEYS, value] as const)
    const page = await context.newPage()
    const seen = crashes(page)
    for (const path of ['/stats', '/settings', '/learn', '/play/cube3']) {
      await page.goto(path)
      await standing(page, `${what} at ${path}`)
      if (path.startsWith('/play')) await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${what} at ${path} runs off the side`).toBeLessThanOrEqual(0)
    }
    expect(seen, what).toEqual([])
    await context.close()
  }
})

test('with storage blocked altogether, every page still works', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError')
      },
    })
  })
  const seen = crashes(page)
  for (const path of ['/', '/learn', '/stats', '/settings', '/play/cube3']) {
    await page.goto(path)
    await standing(page, path)
  }
  await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
  await page.keyboard.press('r')
  await expect(page.getByTestId('solved-status')).toHaveText('Scrambled')
  expect(seen).toEqual([])
})

test('a page that could not be downloaded says so, and loads once it can', async ({ page }) => {
  let broken = true
  await page.route(/screens\/Stats/, (route) => (broken ? route.abort() : route.continue()))
  await page.goto('/stats')
  await expect(page.getByRole('heading', { name: 'This page did not finish loading.' })).toBeVisible()
  broken = false
  await page.getByRole('button', { name: 'Load it again' }).click()
  await expect(page.getByRole('heading', { name: 'Your numbers' })).toBeVisible()
})

// The same "random" mashing every time, so a failure can be repeated.
function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

for (const path of ['/play/cube3', '/learn/cross']) {
  test(`mashing every control and key at once leaves ${path} working`, async ({ page, browserName }) => {
    const seen = crashes(page)
    page.on('dialog', (d) => void d.dismiss())
    await page.goto(path)
    await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
    const next = random(7)
    const keys = ['r', 'U', 'f', 'L', 'd', 'B', 'm', 'E', 's', 'Backspace', 'Control+z', 'Space', 'Escape', 'Enter', 'Tab'].filter(
      // In this build of WebKit, unlike in Safari, Backspace goes back a page.
      (k) => browserName !== 'webkit' || k !== 'Backspace',
    )
    const until = Date.now() + 20_000
    while (Date.now() < until) {
      if (next() < 0.5) await page.keyboard.press(keys[Math.floor(next() * keys.length)])
      else
        await page.evaluate((r) => {
          // Everything but the ways off this page.
          const all = [...document.querySelectorAll<HTMLButtonElement>('button:not(:disabled):not([data-testid="input-mode-hands"])')]
          all[Math.floor(r * all.length)]?.click()
        }, next())
    }
    expect(seen).toEqual([])
    await standing(page, path)
    // And the cube still turns, from a clean start.
    await page.goto(path)
    await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
    await page.keyboard.press('r')
    await expect(page.getByTestId('move-count')).toBeVisible()
    expect(seen).toEqual([])
  })
}
