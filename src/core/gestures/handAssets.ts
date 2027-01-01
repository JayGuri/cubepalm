// The two big files hand tracking needs, about 11 MB over the network: MediaPipe's runtime and the
// hand model. They are fetched here, both at once and counted as they arrive, so that a slow
// connection shows progress instead of an unexplained wait.

/** In the files' addresses, so an upgrade can never pair new code with an old cached runtime. A test checks it against the installed package. */
export const MEDIAPIPE_VERSION = '1.0.1'
export const MODEL_PATH = `/models/hand_landmarker.task?v=${MEDIAPIPE_VERSION}`
/** Sizes once unpacked, which is what the browser counts. Checked by the same test. */
export const RUNTIME_BYTES = 11_756_972
export const MODEL_BYTES = 7_819_105

/** How much has arrived, 0 to 1. */
export type OnProgress = (fraction: number) => void

const FAILED = 'Hand tracking could not be downloaded. Check your connection, then try again.'

/** Downloads one file, reporting each piece as it arrives. */
export async function download(url: string, onBytes: (count: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  try {
    const response = await fetch(url)
    if (!response.ok || !response.body) throw new Error(`${response.status}`)
    const reader = response.body.getReader()
    const parts: Uint8Array[] = []
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value)
      size += value.length
      onBytes(value.length)
    }
    const whole = new Uint8Array(size)
    let at = 0
    for (const part of parts) {
      whole.set(part, at)
      at += part.length
    }
    return whole
  } catch (cause) {
    throw new Error(FAILED, { cause })
  }
}

/**
 * Fetches the runtime and the model. Both are kept here and handed over, not left for MediaPipe to find in
 * the browser's cache: a browser may decline to cache a file this big, and it would be downloaded twice.
 */
export async function downloadHandAssets(runtimeUrl: string, onProgress: OnProgress = () => {}): Promise<{ runtime: Uint8Array<ArrayBuffer>; model: Uint8Array }> {
  let got = 0
  const count = (bytes: number) => {
    got += bytes
    onProgress(Math.min(1, got / (RUNTIME_BYTES + MODEL_BYTES)))
  }
  const [runtime, model] = await Promise.all([download(runtimeUrl, count), download(MODEL_PATH, count)])
  onProgress(1)
  return { runtime, model }
}
