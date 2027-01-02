import { defineConfig, devices } from '@playwright/test'

// Specs that play the game with no camera, so they mean the same in any browser. Safari's engine and
// Firefox run these; Chromium, which has a fake camera to lend, runs everything.
const PLAYING = /(abuse|app-loads|attempt|browsers|cube3-mouse-control|guided-solve|keyboard-control|layout|mirror)\.spec\.ts/

const dev = { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI }
// The built site with the live site's headers, for production.spec.ts. Always built afresh.
const built = { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', timeout: 180_000, reuseExistingServer: false }

export default defineConfig({
  testDir: './tests/e2e',
  // Each puzzle now animates real per-frame WebGL rotations (previously
  // moves were an instant colour-swap with no render-loop cost). Several
  // browser instances doing that at once on this sandbox's CPU budget made
  // scramble/solve timing assertions flaky under the default parallel
  // workers -- 17/17 passed reliably at workers: 1, 2-3 failed intermittently
  // at the default. One worker is slower overall but deterministic.
  workers: 1,
  // The cube is drawn by software in a headless browser, which is many times
  // slower than a graphics card and varies a lot between machines. Budgets are
  // generous so a slow machine reads as slow, not as broken; one retry absorbs
  // a stray stall. Logic failures still fail both attempts.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: 1,
  // DEV_ONLY=1 skips the production build, for a run that does not touch production.spec.ts.
  webServer: process.env.DEV_ONLY ? [dev] : [dev, built],
  use: { baseURL: 'http://localhost:5173' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', testMatch: PLAYING, use: { ...devices['Desktop Safari'], deviceScaleFactor: 1 } },
    // Headless Firefox on a Linux machine with no graphics card has no WebGL, so no cube. With a window
    // (on a virtual screen, in CI) it draws one in software.
    { name: 'firefox', testMatch: PLAYING, use: { ...devices['Desktop Firefox'], headless: !process.env.CI, launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true } } } },
  ],
})
