/// <reference lib="dom" />
import { expect, test } from '@playwright/test'

test('keyboard alone can turn a face, and Shift+key gives the inverse', async ({ page }) => {
  await page.goto('/play/cube3')
  await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('solved-status')).toHaveText('Solved')

  await page.keyboard.press('u')
  await expect(page.getByTestId('solved-status')).toHaveText('Scrambled')
  await expect(page.getByTestId('move-count')).toHaveText('1 move')

  await page.keyboard.press('Shift+U')
  await expect(page.getByTestId('solved-status')).toHaveText('Solved')
  await expect(page.getByTestId('move-count')).toHaveText('2 moves')
})

test('keyboard input works without ever touching the mouse, alongside the existing controls', async ({ page }) => {
  await page.goto('/play/cube3')
  await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
  for (const key of ['r', 'u', 'r', 'u']) await page.keyboard.press(key)
  await expect(page.getByTestId('move-count')).toHaveText('4 moves')
  await expect(page.getByTestId('solved-status')).toHaveText('Scrambled')

  // Mouse-driven Reset must still work after pure-keyboard play.
  await page.getByRole('button', { name: /^reset$/i }).click()
  await expect(page.getByTestId('solved-status')).toHaveText('Solved')
})

test('a key held down turns the layer once, however long it repeats', async ({ page }) => {
  await page.goto('/play/cube3')
  await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
  // A second "down" without an "up" is what a browser sends for auto-repeat.
  for (let i = 0; i < 6; i++) await page.keyboard.down('r')
  await page.keyboard.up('r')
  await expect(page.getByTestId('move-count')).toHaveText('1 move')
  await page.keyboard.press('Shift+R')
  await expect(page.getByTestId('solved-status')).toHaveText('Solved')
})

test('the slices turn from the keyboard, and Ctrl+Z and Backspace take turns back', async ({ page }) => {
  await page.goto('/play/cube3')
  await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
  for (const key of ['m', 'e', 's']) await page.keyboard.press(key)
  await expect(page.getByTestId('move-count')).toHaveText('3 moves')
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Control+z')
  await expect(page.getByTestId('move-count')).toHaveText('0 moves')
  await expect(page.getByTestId('solved-status')).toHaveText('Solved')
  // Nothing left to take back: another press changes nothing.
  await page.keyboard.press('Control+z')
  await expect(page.getByTestId('move-count')).toHaveText('0 moves')
})

test('Undo takes back the newest turn even while earlier ones are still being drawn', async ({ page }) => {
  await page.goto('/play/cube3')
  await expect(page.getByTestId('puzzle-canvas')).toHaveAttribute('data-ready', 'true')
  // All in one go, faster than a single turn can be drawn.
  await page.evaluate(() => {
    for (const init of [{ key: 'r' }, { key: 'u' }, { key: 'z', ctrlKey: true }]) window.dispatchEvent(new KeyboardEvent('keydown', { ...init, cancelable: true }))
  })
  await expect(page.getByTestId('move-count')).toHaveText('1 move')
  // Only R is left, so R' solves it.
  await page.keyboard.press('Shift+R')
  await expect(page.getByTestId('solved-status')).toHaveText('Solved')
})
