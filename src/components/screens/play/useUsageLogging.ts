import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import type { Move, PuzzleId } from '../../../core/puzzles/PuzzlePlugin'
import { expandSteps } from '../../../core/solvers/solveGuide'
import { dominantMethod, flushUsage, recordUsage, type InputMethod } from '../../../state/usageLog'

interface Attempt {
  puzzleId: string
  timer: { start: number | null; end: number | null }
  moveCount: number
  assisted: boolean
  ranked: boolean
  /** The guide on show, if any: a turn is logged as the one it asked for, or not. */
  guideRef: RefObject<{ steps: string[]; index: number } | null>
}

/** Keeps the usage log (this device only; see src/state/usageLog.ts). Returns the function that logs a turn. */
export function useUsageLogging({ puzzleId, timer, moveCount, assisted, ranked, guideRef }: Attempt) {
  const lastTurnAtRef = useRef<number | null>(null)
  const methodsRef = useRef<InputMethod[]>([])

  // A new attempt (the clock back at zero): gaps and the method tally start over.
  useEffect(() => {
    if (timer.start !== null) return
    lastTurnAtRef.current = null
    methodsRef.current = []
  }, [timer.start])

  // A scrambled cube solved: one line in the log. A layout effect, so it is noted before the result is
  // on screen: an ordinary one runs a moment later, and leaving in that moment lost the solve.
  const loggedSolveRef = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (timer.end === null || timer.start === null || loggedSolveRef.current === timer.end) return
    loggedSolveRef.current = timer.end
    recordUsage({ k: 'solve', at: timer.end, ms: timer.end - timer.start, moves: moveCount, m: dominantMethod(methodsRef.current), help: assisted, ranked, p: puzzleId as PuzzleId })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer.end])

  // Written when the page is hidden or the screen is left, not on every turn.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) flushUsage()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      flushUsage()
    }
  }, [])

  return (move: Move, method: InputMethod) => {
    const now = Date.now()
    const g = guideRef.current
    const asked = g ? g.steps[g.index] : null
    recordUsage({
      k: 'turn',
      at: now,
      m: method,
      gap: lastTurnAtRef.current === null ? null : now - lastTurnAtRef.current,
      g: asked === null ? 'none' : expandSteps([move])[0] === asked ? 'on' : 'off',
    })
    lastTurnAtRef.current = now
    methodsRef.current.push(method)
  }
}
