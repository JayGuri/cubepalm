import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createHandTracker } from './handTracker'

// The main-thread stand-in, used only when the worker is given up on.
vi.mock('./HandLandmarkerService', () => ({
  HandLandmarkerService: class {
    delegate = 'CPU'
    async init() {}
    detect() {}
    dispose() {}
  },
}))

let worker: { onmessage?: (e: { data: unknown }) => void; terminated: boolean }

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('createImageBitmap', () => {})
  vi.stubGlobal('OffscreenCanvas', class {})
  vi.stubGlobal(
    'Worker',
    class {
      terminated = false
      constructor() {
        worker = this
      }
      postMessage() {}
      terminate() {
        this.terminated = true
      }
    },
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('a slow download is waited for, as long as it keeps arriving', async () => {
  const seen: number[] = []
  const tracker = createHandTracker((f) => seen.push(f))
  for (const fraction of [0.2, 0.4, 0.6, 0.8]) {
    await vi.advanceTimersByTimeAsync(40_000)
    worker.onmessage!({ data: { type: 'progress', fraction } })
  }
  worker.onmessage!({ data: { type: 'ready', delegate: 'GPU' } })
  expect((await tracker).where).toBe('worker')
  expect(seen).toEqual([0.2, 0.4, 0.6, 0.8])
})

it('a worker that goes quiet is given up on, and the main thread takes over', async () => {
  const tracker = createHandTracker(() => {})
  worker.onmessage!({ data: { type: 'progress', fraction: 0.5 } })
  await vi.advanceTimersByTimeAsync(46_000)
  expect(worker.terminated).toBe(true)
  expect((await tracker).where).toBe('main')
})
