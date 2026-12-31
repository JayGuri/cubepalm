/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test'

// What Hands mode does when the camera or the tracking goes wrong part-way.
// Chromium's fake camera stands in for a webcam.
test.use({
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['camera'],
})
test.setTimeout(180_000)

const counts = (page: Page) => page.evaluate(() => (window as unknown as { __frames: { ok: number; failed: number } }).__frames)

async function openHands(page: Page) {
  await page.goto('/play/cube3')
  await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
  await page.getByTestId('input-mode-hands').click()
  await expect(page.getByTestId('camera-panel')).toHaveAttribute('data-tracker', /worker/, { timeout: 90_000 })
}

test('a few camera frames that cannot be copied do not stop hand tracking', async ({ page }) => {
  await page.addInitScript(() => {
    const frames = { ok: 0, failed: 0 }
    Object.assign(window, { __frames: frames })
    const real = window.createImageBitmap.bind(window) as (...a: unknown[]) => Promise<ImageBitmap>
    window.createImageBitmap = ((...args: unknown[]) => {
      if (args[0] instanceof HTMLVideoElement && frames.failed < 5) {
        frames.failed++
        return Promise.reject(new DOMException('frame not ready', 'InvalidStateError'))
      }
      frames.ok++
      return real(...args)
    }) as typeof window.createImageBitmap
  })
  await openHands(page)
  await expect.poll(async () => (await counts(page)).failed, { timeout: 60_000 }).toBe(5)
  await expect.poll(async () => (await counts(page)).ok, { timeout: 60_000 }).toBeGreaterThan(2)
  await expect(page.getByTestId('gesture-error')).toHaveCount(0)
})

test('unplugging the camera says so, and Try again starts it again', async ({ page }) => {
  await openHands(page)
  await page.getByTestId('gesture-video').evaluate((v) => {
    const track = ((v as HTMLVideoElement).srcObject as MediaStream).getVideoTracks()[0]
    track.dispatchEvent(new Event('ended'))
  })
  await expect(page.getByTestId('gesture-error')).toContainText('disconnected')
  await page.getByTestId('gesture-retry').click()
  await expect(page.getByTestId('gesture-error')).toHaveCount(0)
  await expect(page.getByTestId('camera-panel')).toHaveAttribute('data-tracker', /worker/, { timeout: 90_000 })
})
