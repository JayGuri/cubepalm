import { useEffect, useState } from 'react'
import { CubeLoader } from '../CubeLoader'
import { StickerGrid } from '../cube/StickerGrid'
import { prefersReducedMotion } from '../../motion/stagger'
import { STICKER } from './places'

// What tells the state of a page: still loading (a cube putting itself in
// order), or lost (a face that came apart).

const { white: W, yellow: Y, red: R, orange: O, green: G, blue: B } = STICKER
const MIXES = [
  [R, W, G, B, Y, O, G, R, W],
  [O, B, Y, W, G, R, B, Y, G],
  [Y, G, W, R, O, B, W, O, R],
]

/**
 * The fallback while a page's code downloads. It waits a moment first, so a
 * quick load shows nothing at all instead of a flash.
 */
export function PageLoader({ label = 'Loading the page' }: { label?: string }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const show = window.setTimeout(() => setShown(true), 200)
    return () => clearTimeout(show)
  }, [])
  return (
    <div className="grid min-h-dvh flex-1 place-items-center bg-ink" role="status">
      <div className={`flex flex-col items-center gap-2 transition-opacity duration-200 ${shown ? '' : 'opacity-0'}`}>
        <CubeLoader />
        <span className="text-sm text-fg-faint">{label}</span>
      </div>
    </div>
  )
}

/** A face that comes apart as it appears: what is shown when a page is missing or broken. */
export function ScrambledFace({ sticker = 30 }: { sticker?: number }) {
  const [colours, setColours] = useState(() => (prefersReducedMotion() ? MIXES[0] : Array<string>(9).fill(G)))
  useEffect(() => {
    const t = window.setTimeout(() => setColours(MIXES[0]), 250)
    return () => clearTimeout(t)
  }, [])
  return <StickerGrid colours={colours} sticker={sticker} gap={Math.round(sticker / 7)} from="first" each={55} duration={460} />
}
