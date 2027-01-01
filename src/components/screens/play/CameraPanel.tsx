import type { RefObject } from 'react'
import { CameraDebugOverlay } from '../../CameraDebugOverlay'
import { GestureConfidenceIndicator } from '../../GestureConfidenceIndicator'
import { HAND_COLOR } from '../../../core/gestures/signGestures'
import type { GestureFeed } from '../../../core/gestures/useHandGestures'
import { CubeLoader } from '../../CubeLoader'
import { PANEL, PANEL_BUTTON } from './buttonStyles'

/** The small live view of your hands, with what the camera currently reads from them. */
export function CameraPanel({
  videoRef,
  feed,
  tracker,
  ready,
  progress,
  error,
  onRetry,
  signs,
}: {
  videoRef: RefObject<HTMLVideoElement | null>
  feed: GestureFeed
  /** Where the hand model is running; shown as a tooltip for troubleshooting. */
  tracker: string | null
  /** The camera is running and the hand model has loaded. */
  ready: boolean
  /** How much of the hand model has been downloaded, 0 to 1. */
  progress: number
  error: string | null
  /** Start the camera again, after an error. */
  onRetry: () => void
  /** The signs being held right now, as notation (e.g. "R"). */
  signs: string[]
}) {
  return (
    <div
      data-testid="camera-panel"
      data-tracker={tracker ?? ''}
      title={tracker ? `Hand tracking: ${tracker}` : undefined}
      className={`absolute right-3 top-3 w-36 @max-[19rem]:w-28 rounded-xl p-1 transition duration-300 ease-soft starting:opacity-0 @min-[40rem]:right-4 @min-[40rem]:top-4 @min-[40rem]:w-64 [@media(max-height:30rem)]:@min-[40rem]:w-48 ${PANEL}`}
    >
      {/* The picture sits in the plastic like a screen. */}
      <div className="relative aspect-video overflow-hidden rounded-lg bg-black shadow-[inset_0_0_0_1px_rgb(0_0_0/0.6)]">
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        <video ref={videoRef} className="h-full w-full -scale-x-100 object-cover" playsInline muted data-testid="gesture-video" />
        <CameraDebugOverlay feed={feed} width={256} height={144} />
        {!ready && !error && (
          <div className="absolute inset-0 flex items-center justify-center gap-1 px-1.5 text-[0.7rem] leading-snug text-fg-muted @min-[40rem]:gap-3 @min-[40rem]:text-xs" data-testid="camera-starting">
            <CubeLoader progress={progress} cubie={9} />
            {progress < 1 ? (
              <p className="min-w-0">
                <b className="block tabular-nums text-fg">Loading {Math.floor(progress * 100)}%</b>
                <span className="@max-[19rem]:hidden">11 MB, only the first time</span>
              </p>
            ) : (
              <p className="min-w-0">Starting. Allow the camera if asked.</p>
            )}
          </div>
        )}
      </div>
      {/* What the camera reads (on a narrow stage the panel is small: the reading stays, the hint
          goes). With no camera there is nothing to read, so only the problem is shown. */}
      {error ? (
        <div className="mt-1 rounded-lg bg-sticker-red/12 px-2 py-1.5 text-[0.7rem] leading-snug text-[#ff9aa8] @min-[40rem]:text-xs">
          <p role="alert" data-testid="gesture-error">
            {error}
          </p>
          <button type="button" data-testid="gesture-retry" onClick={onRetry} className={`${PANEL_BUTTON} mt-1.5 w-full`}>
            Try again
          </button>
        </div>
      ) : (
        // Until the tracker is running it has seen nothing, so it says nothing; the line keeps its place.
        <div className={`flex items-center justify-between gap-2 px-1.5 pb-0.5 pt-1.5 ${ready ? '' : 'invisible'}`}>
          <GestureConfidenceIndicator feed={feed} />
          <span className="shrink-0 text-xs text-fg-muted @max-[40rem]:hidden" data-testid="gesture-state">
            {signs.length
              ? signs.map((s, i) => (
                  <span key={s}>
                    {i > 0 && ' + '}
                    <b className="font-display font-bold" style={{ color: HAND_COLOR[s.endsWith("'") ? 'Left' : 'Right'] }}>
                      {s.replaceAll("'", '’')}
                    </b>
                  </span>
                ))
              : 'Show a sign'}
          </span>
        </div>
      )}
    </div>
  )
}
