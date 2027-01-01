/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test'
import { readableClipboard } from './clipboard'

// An attempt outlives the page it was started on, and a scramble can be sent as a link.

const ready = (page: Page) => expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
const seconds = async (page: Page) => {
  const [m, s] = (await page.getByTestId('solve-timer').innerText()).split(':').map(Number)
  return m * 60 + s
}

async function useScramble(page: Page, text: string) {
  await page.getByTestId('custom-scramble').click()
  await page.getByTestId('scramble-input').fill(text)
  await page.getByTestId('scramble-use').click()
}

for (const puzzle of ['cube3', 'mirror']) {
  test(`a refresh keeps the solve in progress (${puzzle})`, async ({ page }) => {
    await page.goto(`/play/${puzzle}`)
    await ready(page)
    await useScramble(page, "R U F'")
    await page.keyboard.press('f')
    await expect(page.getByTestId('move-count')).toHaveText('1 move')
    await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(2)

    await page.reload()
    await ready(page)
    await expect(page.getByTestId('solved-status')).toHaveText('Scrambled')
    await expect(page.getByTestId('scramble-length')).toHaveText('Scramble: 3')
    await expect(page.getByTestId('move-count')).toHaveText('1 move')
    const clock = await seconds(page)
    expect(clock).toBeGreaterThanOrEqual(2)
    expect(clock).toBeLessThan(20)

    // Undo still stops at the scramble, and the solve still finishes.
    await page.getByRole('button', { name: /^undo$/i }).click()
    await expect(page.getByRole('button', { name: /^undo$/i })).toBeDisabled()
    for (const key of ['f', 'Shift+U', 'Shift+R']) await page.keyboard.press(key)
    await expect(page.getByTestId('solved-status')).toHaveText('Solved')
    await expect(page.getByTestId('solve-summary')).toBeVisible()

    // A finished attempt is not brought back.
    await page.reload()
    await ready(page)
    await expect(page.getByTestId('solved-status')).toHaveText('Solved')
    await expect(page.getByTestId('move-count')).toHaveText('0 moves')
  })
}

test('looking at another page and coming back keeps the solve too, and each puzzle has its own', async ({ page }) => {
  await page.goto('/play/cube3')
  await ready(page)
  await useScramble(page, 'R U')
  await page.keyboard.press('l')
  await expect(page.getByTestId('move-count')).toHaveText('1 move')
  await page.goto('/play/mirror')
  await ready(page)
  await expect(page.getByTestId('solved-status')).toHaveText('Solved')
  await page.goBack()
  await ready(page)
  await expect(page.getByTestId('move-count')).toHaveText('1 move')
  await expect(page.getByTestId('scramble-length')).toHaveText('Scramble: 2')
})

test('storage holding nonsense gives a fresh cube, not a broken one', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cubepalm.attempt.v1', '{"cube3":{"moves":["R","boom"],"startLength":1}}'))
  await page.goto('/play/cube3')
  await ready(page)
  await expect(page.getByTestId('solved-status')).toHaveText('Solved')
})

test('a link carries a scramble to whoever opens it', async ({ page, context, browser, browserName }) => {
  await readableClipboard(context, browserName)
  await page.goto('/play/cube3')
  await ready(page)
  await page.getByTestId('custom-scramble').click()
  await page.getByTestId('scramble-input').fill("R U' F2")
  await page.getByTestId('scramble-link').click()
  await expect(page.getByTestId('scramble-link-status')).toContainText('Link copied')
  const url = await page.evaluate(() => navigator.clipboard.readText())
  expect(url).toMatch(/\/play\/cube3\?scramble=R_U-_F2$/)

  const friend = await (await browser.newContext()).newPage()
  await friend.goto(url)
  await ready(friend)
  await expect(friend.getByTestId('scramble-length')).toHaveText('Scramble: 4')
  await expect(friend.getByTestId('move-count')).toHaveText('0 moves')
  // The address is clean again, so a refresh carries on rather than starting over.
  await expect(friend).toHaveURL(/\/play\/cube3$/)
  await friend.keyboard.press('f')
  await expect(friend.getByTestId('move-count')).toHaveText('1 move')
  await friend.reload()
  await ready(friend)
  await expect(friend.getByTestId('move-count')).toHaveText('1 move')
  await friend.context().close()
})

test('a link with a broken scramble says so and leaves the cube alone', async ({ page }) => {
  await page.goto('/play/cube3?scramble=R_banana')
  await ready(page)
  await expect(page.getByText('The scramble in that link could not be read.')).toBeVisible()
  await expect(page.getByTestId('solved-status')).toHaveText('Solved')
})

test('a random scramble solved by hand sets a best time and lands on the stats page', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/play/cube3')
  await ready(page)
  await page.getByRole('button', { name: 'Scramble', exact: true }).click()
  const length = page.getByTestId('scramble-length')
  await expect(length).toBeVisible({ timeout: 60_000 })
  // The deal is over once the cube can be scrambled again.
  await expect(page.getByRole('button', { name: 'Scramble', exact: true })).toBeEnabled({ timeout: 60_000 })
  const scramble = (await length.getAttribute('title'))!.split('\n')[0].split(' ')
  for (const move of scramble.reverse()) {
    const key = move[0].toLowerCase()
    await page.keyboard.press(move.includes('2') ? `Alt+${key}` : move.endsWith("'") ? key : `Shift+${key.toUpperCase()}`)
  }
  await expect(page.getByTestId('solved-status')).toHaveText('Solved', { timeout: 60_000 })
  await expect(page.getByTestId('solve-summary')).toHaveText('New best')

  await page.goto('/stats')
  const history = page.getByTestId('solve-history')
  await expect(history).toHaveCount(1)
  await expect(history.getByTestId('solve-table').locator('tbody tr')).toHaveCount(1)
  await expect(history).toContainText('Keyboard')
  // One solve: no average yet, and no chart of a single dot.
  await expect(history).toContainText('not enough yet')
  await expect(page.getByTestId('solve-chart')).toHaveCount(0)
})

test('a solve made in one tab is not wiped out by another', async ({ page, context }) => {
  await page.goto('/play/cube3')
  await ready(page)
  await page.keyboard.press('r')
  const log = () => page.evaluate(() => JSON.parse(localStorage.getItem('cubepalm.usage.v1') ?? '[]') as { k: string }[])
  await expect.poll(async () => (await log()).length).toBe(1)
  const other = await context.newPage()
  await other.goto('/')
  await other.evaluate(() => {
    const solve = { k: 'solve', at: Date.now(), ms: 30_000, moves: 40, m: 'keys', help: false, ranked: true, p: 'cube3' }
    localStorage.setItem('cubepalm.usage.v1', JSON.stringify([...JSON.parse(localStorage.getItem('cubepalm.usage.v1')!), solve]))
  })
  await page.bringToFront()
  await page.keyboard.press('u')
  await expect.poll(async () => (await log()).map((e) => e.k)).toEqual(['turn', 'solve', 'turn'])
})
