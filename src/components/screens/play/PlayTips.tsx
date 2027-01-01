import type { ReactNode } from 'react'
import { CLOSE, KBD, KEY_SURFACE, PANEL } from './buttonStyles'

/** The small key that brings the tips back. */
export function TipsButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      data-testid="tips-open"
      onClick={onClick}
      aria-label="Show tips"
      title="How to turn the cube"
      className={`absolute left-3 top-3 grid h-9 w-9 place-items-center rounded-lg font-display text-base font-bold transition duration-200 ease-click pointer-coarse:h-11 pointer-coarse:w-11 sm:left-4 sm:top-4 ${KEY_SURFACE}`}
    >
      ?
    </button>
  )
}

/** First-visit tips. A strip along the top of a tablet, a card in the corner where there is room beside the cube. */
export function MouseTips({ onClose, mirror, touch }: { onClose: () => void; mirror: boolean; /** No mouse or keyboard to explain. */ touch: boolean }) {
  return (
    <div
      data-testid="mouse-tips"
      className={`absolute inset-x-3 top-3 max-h-[calc(100%-1.5rem)] overflow-y-auto rounded-xl p-4 text-sm text-fg-muted transition duration-300 ease-soft starting:-translate-y-1 starting:opacity-0 @min-[40rem]:inset-x-4 @min-[40rem]:top-4 @min-[40rem]:max-h-[calc(100%-2rem)] @min-[60rem]:right-auto @min-[60rem]:w-72 ${PANEL}`}
    >
      <div className="-mr-1.5 -mt-1.5 mb-1.5 flex items-center justify-between gap-3">
        <h2 className="font-display text-base font-bold text-fg">How to turn the cube</h2>
        <button type="button" onClick={onClose} aria-label="Hide tips" className={CLOSE}>
          ×
        </button>
      </div>
      <ul className="space-y-1.5">
        {mirror && (
          <li>
            <b className="text-fg">Solved</b> when the blocks form a perfect cube again. The thick blocks belong on the
            Right, Top and Front.
          </li>
        )}
        <li>
          <b className="text-fg">Drag a {mirror ? 'block' : 'piece'}</b> to turn its layer.
        </li>
        <li>
          <b className="text-fg">Drag empty space</b> {touch ? 'to look around; pinch to zoom.' : 'or right-drag to look around; scroll to zoom.'}
        </li>
        {!touch && (
          <>
            <li className="max-sm:hidden">
              Or press <Kbd>R</Kbd> <Kbd>U</Kbd> <Kbd>F</Kbd> <Kbd>L</Kbd> <Kbd>D</Kbd> <Kbd>B</Kbd>, with <Kbd>Shift</Kbd> to turn
              the other way. <Kbd>M</Kbd> <Kbd>E</Kbd> <Kbd>S</Kbd> turn the middle layers.
            </li>
            <li className="max-sm:hidden">
              <Kbd>Space</Kbd> locks the view; <Kbd>Backspace</Kbd> or <Kbd>Ctrl</Kbd> <Kbd>Z</Kbd> undoes a turn.
            </li>
          </>
        )}
        {touch && (
          <li>
            Or tap a <b className="text-fg">letter</b> below to turn that side. The arrow beside them turns it the other way.
          </li>
        )}
      </ul>
      <p className="mt-3 border-t border-white/8 pt-3 max-sm:hidden">
        Press <b className="text-fg">Scramble</b> and solve it yourself. Stuck? <b className="text-fg">Guide me</b> shows the
        next move.
      </p>
      <p className="mt-2 @max-[60rem]:hidden">
        <b className="text-fg">Undo</b> takes back your own turns and <b className="text-fg">Reset</b> returns to the scramble
        you were given; neither solves it for you. The arrow beside Scramble sets up one you choose.
      </p>
    </div>
  )
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className={KBD}>{children}</kbd>
}
