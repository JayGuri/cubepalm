import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { downloadHandAssets, MEDIAPIPE_VERSION, type OnProgress } from './handAssets'
import type { Handedness, LandmarkFrame } from './landmarks'

// Thin wrapper over MediaPipe (spec 8.1). Everything downstream consumes the
// plain LandmarkFrame shape instead of MediaPipe types, which is what keeps the
// gesture FSM testable without this file, a camera, or WASM.

const WASM_PATH = '/mediapipe/wasm'

export class HandLandmarkerService {
  private landmarker: HandLandmarker | null = null
  private lastTimestamp = -1
  /** Which processor the model ended up on; null until it has started. */
  delegate: 'GPU' | 'CPU' | null = null

  /**
   * `inWorker`: load the build of the runtime that a module worker can import.
   * `onProgress` hears how much of the download has arrived; after that the model still has to start.
   */
  async init(inWorker = false, onProgress?: OnProgress): Promise<void> {
    if (this.landmarker) return
    // Both the runtime and the model are served from our own origin, so the app
    // keeps working offline after first load and never depends on a CDN.
    const files = await FilesetResolver.forVisionTasks(WASM_PATH, inWorker)
    const version = `?v=${MEDIAPIPE_VERSION}`
    const { runtime, model } = await downloadHandAssets(files.wasmBinaryPath + version, onProgress)
    const wasmBinaryPath = URL.createObjectURL(new Blob([runtime], { type: 'application/wasm' }))
    const vision = { ...files, wasmLoaderPath: files.wasmLoaderPath + version, wasmBinaryPath }
    const create = (delegate: 'GPU' | 'CPU') =>
      HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetBuffer: model, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
      })
    // The GPU is several times faster, but some browsers and drivers refuse it.
    // The CPU always works, so try that before giving up.
    try {
      this.landmarker = await create('GPU')
      this.delegate = 'GPU'
    } catch {
      try {
        this.landmarker = await create('CPU')
        this.delegate = 'CPU'
      } catch (cause) {
        throw new Error(
          `Hand tracking could not start on this device (neither its graphics card nor its processor could run the model). ${(cause as Error)?.message ?? ''}`.trim(),
        )
      }
    } finally {
      URL.revokeObjectURL(wasmBinaryPath)
    }
  }

  get ready(): boolean {
    return this.landmarker !== null
  }

  /** Runs detection for one video frame and converts it to a LandmarkFrame. */
  detect(video: HTMLVideoElement | ImageBitmap, timestampMs: number): LandmarkFrame | null {
    if (!this.landmarker) return null
    // MediaPipe rejects a timestamp that does not advance; a paused or stalled
    // video replays the same one, so skip rather than throw.
    if (timestampMs <= this.lastTimestamp) return null
    this.lastTimestamp = timestampMs
    const frame = toLandmarkFrame(this.landmarker.detectForVideo(video, timestampMs), timestampMs)
    // Landmarks are fractions of the picture's width and height, so anything
    // that measures them needs the picture's shape to put them on one scale.
    const width = 'videoWidth' in video ? video.videoWidth : video.width
    const height = 'videoHeight' in video ? video.videoHeight : video.height
    if (width > 0 && height > 0) frame.aspect = width / height
    return frame
  }

  dispose(): void {
    this.landmarker?.close()
    this.landmarker = null
    this.delegate = null
    this.lastTimestamp = -1
  }
}

function toLandmarkFrame(
  result: HandLandmarkerResult,
  timestampMs: number,
): LandmarkFrame {
  const hands = (result.landmarks ?? []).map((landmarks, i) => {
    const category = result.handedness?.[i]?.[0]
    return {
      landmarks: landmarks.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      handedness: (category?.categoryName === 'Left' ? 'Left' : 'Right') as Handedness,
      score: category?.score ?? 0,
    }
  })
  return { hands, timestampMs }
}
