/// <reference lib="webworker" />
import { HandLandmarkerService } from './HandLandmarkerService'
import type { LandmarkFrame } from './landmarks'

// Hand tracking off the main thread. Finding two hands in a camera frame takes
// tens of milliseconds; done on the main thread, 25 times a second, that leaves
// little time to draw the cube. Here it costs the page nothing but the copy of
// the frame.

export type TrackerRequest = { type: 'init' } | { type: 'frame'; bitmap: ImageBitmap; timestampMs: number }

export type TrackerResponse =
  | { type: 'progress'; fraction: number }
  | { type: 'ready'; delegate: 'GPU' | 'CPU' }
  | { type: 'failed'; error: string }
  | { type: 'result'; frame: LandmarkFrame | null }

// MediaPipe loads its runtime with a dynamic import of a file we serve from
// /mediapipe/wasm, and looks for `self.import` to do it with. The dev server
// rewrites every import() it can see and refuses to serve files in public/ as
// modules, so there it is built where Vite cannot see it. The live site forbids
// code made from text (see the headers in vercel.json), and a production build
// leaves import() alone, so there it is the plain one.
const nativeImport: (url: string) => Promise<unknown> = import.meta.env.DEV
  ? (new Function('url', 'return import(url)') as (url: string) => Promise<unknown>)
  : (url) => import(/* @vite-ignore */ url)
;(self as unknown as { import: typeof nativeImport }).import = nativeImport

// MediaPipe needs WebGL, and some browsers (WebKit on Linux, for one) have none inside a worker. Asked
// before the download: found out after it, the main thread would have to fetch all 11 MB again.
const hasWebGL = () => {
  const canvas = new OffscreenCanvas(1, 1)
  return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
}

const service = new HandLandmarkerService()
const reply = (message: TrackerResponse) => self.postMessage(message)

self.onmessage = async (e: MessageEvent<TrackerRequest>) => {
  const request = e.data
  if (request.type === 'init') {
    try {
      if (!hasWebGL()) throw new Error('no WebGL in a worker here')
      await service.init(true, (fraction) => reply({ type: 'progress', fraction }))
      reply({ type: 'ready', delegate: service.delegate ?? 'CPU' })
    } catch (err) {
      reply({ type: 'failed', error: (err as Error).message })
    }
    return
  }
  let frame: LandmarkFrame | null = null
  try {
    frame = service.detect(request.bitmap, request.timestampMs)
  } catch {
    // One bad frame is not worth stopping for; the next one gets its own try.
  } finally {
    request.bitmap.close()
  }
  reply({ type: 'result', frame })
}
