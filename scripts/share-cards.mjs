// Redraws the pictures a shared link shows (public/og/*.png, 1200x630): the real pages of the running
// site, without the first-visit tips. Start `npm run dev`, then `node scripts/share-cards.mjs`.
import { chromium } from '@playwright/test'

const CARDS = [
  ['cube3', "/play/cube3?scramble=R_U_F_L2_D-_B_R-_U2"],
  ['mirror', '/play/mirror?scramble=R_U_F-_L'],
  ['learn', '/learn'],
  ['how', '/how'],
]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
await page.addInitScript(() => localStorage.setItem('cubepalm.tips.v1', 'dismissed'))
for (const [name, path] of CARDS) {
  await page.goto(`http://localhost:5173${path}`)
  await page.waitForTimeout(4000)
  await page.screenshot({ path: `public/og/${name}.png` })
}
await browser.close()
