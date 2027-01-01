/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test'

// Hands mode in every browser. Only Chromium has a fake camera to lend, so here a drawing stands in
// for one: everything after the camera (the download, the worker, the model) is the real thing.

async function withDrawnCamera(page: Page) {
  await page.addInitScript(() => {
    const getUserMedia = async () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 })
      const g = canvas.getContext('2d')!
      setInterval(() => {
        g.fillStyle = `hsl(${Date.now() / 20} 50% 50%)`
        g.fillRect(0, 0, 640, 480)
      }, 40)
      return canvas.captureStream(25)
    }
    // On the prototype: WebKit forgets what is set on navigator.mediaDevices itself.
    if (window.MediaDevices) MediaDevices.prototype.getUserMedia = getUserMedia
    else Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia } })
  })
}

async function openPlay(page: Page) {
  await page.goto('/play/cube3')
  // Playwright's WebKit for Windows cannot turn a drawing into a camera. Its Linux build is asked the same.
  test.skip(!(await page.evaluate(() => 'captureStream' in HTMLCanvasElement.prototype)), 'this browser cannot draw a camera')
  await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
}

test('hand tracking starts, and the cube still turns while it runs', async ({ page }) => {
  test.setTimeout(180_000)
  await withDrawnCamera(page)
  let downloads = 0
  page.on('request', (r) => void (r.url().includes('hand_landmarker.task') && downloads++))
  await openPlay(page)
  await page.getByTestId('input-mode-hands').click()
  await expect(page.getByTestId('camera-panel')).toHaveAttribute('data-tracker', /(worker|main)\/(GPU|CPU)/, { timeout: 150_000 })
  expect(downloads, 'the model is downloaded once, wherever it ends up running').toBe(1)
  await expect(page.getByTestId('gesture-error')).toHaveCount(0)
  await page.keyboard.press('r')
  await expect(page.getByTestId('solved-status')).toHaveText('Scrambled')
})

test('the download shows how far it has got, and a failed one says so and can be tried again', async ({ page }) => {
  test.setTimeout(180_000)
  await withDrawnCamera(page)
  let broken = true
  await page.route(/hand_landmarker\.task/, async (route) => {
    if (broken) return route.abort()
    return route.continue()
  })
  await openPlay(page)
  await page.getByTestId('input-mode-hands').click()
  await expect(page.getByTestId('gesture-error')).toContainText('Check your connection', { timeout: 60_000 })
  broken = false
  await page.getByTestId('gesture-retry').click()
  await expect(page.getByTestId('camera-starting')).toContainText(/Loading \d+%|Starting/)
  await expect(page.getByTestId('camera-panel')).toHaveAttribute('data-tracker', /(worker|main)/, { timeout: 150_000 })
})
