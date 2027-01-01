/// <reference lib="dom" />
import type { BrowserContext } from '@playwright/test'

/** Lets a test read what was copied. Only Chromium lends its clipboard; elsewhere a stand-in remembers it. */
export async function readableClipboard(context: BrowserContext, browserName: string) {
  if (browserName === 'chromium') return context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await context.addInitScript(() => {
    let text = ''
    const clipboard = { writeText: async (t: string) => void (text = t), readText: async () => text }
    Object.defineProperty(navigator, 'clipboard', { value: clipboard })
  })
}
