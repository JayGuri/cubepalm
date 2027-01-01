import { expect, test } from '@playwright/test'

// Every page must fit the screen it is on: nothing running off the right edge,
// at the narrowest phone still in common use, a larger phone, a tablet and a
// laptop. A page that scrolls sideways has something overlapping or cut off.

const SIZES = [
  { name: 'small phone', width: 320, height: 640 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'phone on its side', width: 667, height: 331 },
]
const PAGES = ['/', '/learn', '/learn/cross', '/play/cube3', '/play/mirror', '/settings', '/stats', '/record', '/privacy']

for (const size of SIZES) {
  test(`no page runs off the side of a ${size.name} (${size.width} wide)`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: size.width, height: size.height })
    for (const path of PAGES) {
      await page.goto(path)
      await page.waitForTimeout(500)
      const overflow = await page.evaluate('document.documentElement.scrollWidth - window.innerWidth')
      expect(overflow, `${path} is ${overflow}px wider than a ${size.name}`).toBeLessThanOrEqual(0)
    }
    // The recorder once it is running (no camera here, so it shows its waiting state).
    await page.goto('/record')
    await page.getByTestId('record-start').click()
    await expect(page.getByTestId('record-step')).toBeVisible()
    expect(await page.evaluate('document.documentElement.scrollWidth - window.innerWidth')).toBeLessThanOrEqual(0)
    // Its two parts stack without overlapping: the status sits below or beside the prompt, never on it.
    const prompt = (await page.getByText(/Show the sign for R/).boundingBox())!
    const status = (await page.getByTestId('record-phase').boundingBox())!
    const overlap = prompt.x < status.x + status.width && status.x < prompt.x + prompt.width && prompt.y < status.y + status.height && status.y < prompt.y + prompt.height
    expect(overlap).toBe(false)
  })
}

test('the header sits in the same place on every page, and inside the window', async ({ page }) => {
  for (const width of [1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    const seen = new Set<string>()
    for (const path of ['/', '/learn', '/how', '/settings', '/stats', '/record', '/no-such-page']) {
      await page.goto(path)
      const box = (await page.getByRole('navigation', { name: 'Main' }).boundingBox())!
      const menu = (await page.getByRole('button', { name: 'Menu', exact: true }).boundingBox())!
      expect(menu.x + menu.width, `${path} at ${width}`).toBeLessThanOrEqual(box.x + box.width + 1)
      expect(box.x).toBeGreaterThanOrEqual(0)
      seen.add(`${Math.round(box.x)},${Math.round(box.y)},${Math.round(box.width)}`)
    }
    expect([...seen], `at ${width} wide`).toHaveLength(1)
  }
})

// Touch screens of every common shape: the cube must stay big enough to see and turn, with every control in view.
const TOUCH = [
  { name: 'small phone', width: 320, height: 568, cube: 170 },
  { name: 'phone', width: 390, height: 844, cube: 300 },
  { name: 'small phone on its side', width: 568, height: 320, cube: 190 },
  { name: 'phone on its side', width: 667, height: 331, cube: 200 },
  { name: 'large phone on its side', width: 844, height: 390, cube: 250 },
  { name: 'tablet', width: 768, height: 1024, cube: 380 },
  { name: 'tablet on its side', width: 1180, height: 820, cube: 500 },
]

for (const { name, width, height, cube } of TOUCH) {
  test(`on a ${name}, the cube is big enough and every control can be reached`, async ({ browser, browserName }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, ...(browserName === 'firefox' ? {} : { isMobile: true }) })
    const page = await context.newPage()
    for (const path of ['/play/cube3', '/learn/cross']) {
      await page.goto(path)
      const canvas = page.getByTestId('puzzle-canvas')
      await expect(canvas).toHaveAttribute('data-ready', 'true')
      const box = (await canvas.boundingBox())!
      expect(Math.min(box.width, box.height), `${path}: the cube's space is ${Math.round(box.width)}x${Math.round(box.height)}`).toBeGreaterThanOrEqual(cube)
      const hidden = await page.evaluate(() =>
        [...document.querySelectorAll('header a, header button, footer a, footer button, [data-testid=move-pad] button')]
          .filter((el) => {
            const r = el.getBoundingClientRect()
            if (!r.width) return false
            const inside = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
            const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            return !inside || !top || !(el === top || el.contains(top))
          })
          .map((el) => el.getAttribute('aria-label') || el.textContent),
      )
      expect(hidden, `${path}: out of view or covered`).toEqual([])
    }
    // In Hands mode the camera and the button for the signs share the top of the stage.
    await page.goto('/play/cube3')
    await page.getByTestId('input-mode-hands').click()
    const camera = (await page.getByTestId('camera-panel').boundingBox())!
    const signs = page.getByTestId('show-signs')
    if (await signs.isVisible()) {
      const button = (await signs.boundingBox())!
      expect(button.x + button.width, 'the signs button runs under the camera').toBeLessThanOrEqual(camera.x)
    }
    await context.close()
  })
}

for (const { name, width, height } of TOUCH) {
  test(`on a ${name}, neither the guide nor the solution player covers the cube`, async ({ browser, browserName }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, ...(browserName === 'firefox' ? {} : { isMobile: true }) })
    const page = await context.newPage()
    await page.goto('/play/cube3?scramble=R_U_F_L2_D-_B')
    await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
    await page.getByTestId('guide-me').click()
    await expect(page.getByTestId('guide-step')).toBeAttached({ timeout: 60_000 })
    // The cube is drawn in the middle of its canvas, a little over half its height.
    const clear = (panelId: string) => async () => {
      const canvas = (await page.getByTestId('puzzle-canvas').boundingBox())!
      const panel = (await page.getByTestId(panelId).boundingBox())!
      const middle = canvas.y + canvas.height / 2
      const half = Math.min(canvas.width, canvas.height) * 0.3
      return panel.y >= middle + half || panel.y + panel.height <= middle - half
    }
    await expect.poll(clear('guide-panel')).toBe(true)
    await page.getByTestId('guide-stop').click()
    await page.getByRole('button', { name: 'Solve for me' }).click()
    await expect(page.getByTestId('solution-play')).toBeVisible({ timeout: 60_000 })
    await expect.poll(clear('solution-player')).toBe(true)
    await context.close()
  })
}
