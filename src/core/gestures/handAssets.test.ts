/// <reference types="node" />
import { readFileSync, statSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { download, downloadHandAssets, MEDIAPIPE_VERSION, MODEL_BYTES, RUNTIME_BYTES } from './handAssets'

const PACKAGE = 'node_modules/@mediapipe/tasks-vision'
const body = (...sizes: number[]) =>
  new Response(
    new ReadableStream({
      start(c) {
        sizes.forEach((n, i) => c.enqueue(new Uint8Array(n).fill(i + 1)))
        c.close()
      },
    }),
  )

describe('the hand tracking download', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('knows the version and sizes of the files it is really fetching', () => {
    expect(MEDIAPIPE_VERSION).toBe(JSON.parse(readFileSync(`${PACKAGE}/package.json`, 'utf8')).version)
    expect(statSync(`${PACKAGE}/wasm/vision_wasm_module_internal.wasm`).size).toBe(RUNTIME_BYTES)
    expect(statSync('public/models/hand_landmarker.task').size).toBe(MODEL_BYTES)
  })

  it('puts a file back together from its pieces', async () => {
    vi.stubGlobal('fetch', async () => body(2, 1))
    const counted: number[] = []
    expect([...(await download('/x', (n) => counted.push(n)))]).toEqual([1, 1, 2])
    expect(counted).toEqual([2, 1])
  })

  it('reports progress that only goes up, and ends at 1', async () => {
    vi.stubGlobal('fetch', async () => body(1_000_000, 2_000_000, 500_000))
    const seen: number[] = []
    await downloadHandAssets('/runtime', (f) => seen.push(f))
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
    expect(seen.at(-1)).toBe(1)
  })

  it('says what to do when the download fails, whichever way it fails', async () => {
    for (const fetch of [async () => new Response('no', { status: 404 }), async () => Promise.reject(new TypeError('network'))]) {
      vi.stubGlobal('fetch', fetch)
      await expect(download('/x', () => {})).rejects.toThrow(/Check your connection/)
    }
  })
})
