import { useRef, useState } from 'react'
import type { Lesson } from '../../../core/academy/lessons'
import { stageDone } from '../../../core/academy/stages'
import { teachSolve, type TeachStep } from '../../../core/academy/teach/teach'
import type { Move } from '../../../core/puzzles/PuzzlePlugin'
import { expandSteps } from '../../../core/solvers/solveGuide'
import { usePuzzleStore } from '../../../state/puzzleStore'

// A half turn is two quarter turns that may go either way round ("F~"), so long as both go the same way.
const quarters = (moves: string[]) => moves.flatMap((m) => (m.includes('2') ? [`${m[0]}~`, `${m[0]}~`] : [m]))

/**
 * "Guide me through it": the teaching solver, one step at a time. It holds the
 * step on show and the quarter turns of it still to make. The learner's turns
 * are matched against them; a turn that is not the one asked for, or an Undo,
 * makes the solver look again from wherever the cube is.
 */
export function useTeachGuide(lesson: Lesson | undefined, drainQueue: () => Promise<unknown>, setNote: (note: string | null) => void) {
  const [teach, setTeachState] = useState<{ step: TeachStep; total: number; pending: string[] } | null>(null)
  const teachRef = useRef(teach)
  const setTeach = (t: typeof teach) => {
    teachRef.current = t
    setTeachState(t)
  }
  const tokenRef = useRef(0)

  const stopTeach = () => {
    tokenRef.current++
    if (teachRef.current) setTeach(null)
  }

  const beginTeach = async (note?: string) => {
    const token = ++tokenRef.current
    await drainQueue()
    if (token !== tokenRef.current) return
    const { state: now } = usePuzzleStore.getState()
    if (!now) return
    if (lesson?.goal && stageDone(lesson.goal, now)) return setTeach(null)
    const step = teachSolve(now)[0]
    if (!step) return setTeach(null)
    const pending = quarters(step.moves)
    setTeach({ step, total: pending.length, pending })
    setNote(note ?? null)
  }

  /** Called with each turn the learner makes, before it lands. */
  const followTeach = (move: Move) => {
    const t = teachRef.current
    if (!t) return
    let pending = t.pending
    let off = false
    for (const q of expandSteps([move])) {
      const p = pending[0]
      if (!p || !(p === q || (p.endsWith('~') && p[0] === q[0]))) off = true
      else if (p.endsWith('~') && pending[1]?.[0] === q[0] && pending[1].endsWith('~')) pending = [q, ...pending.slice(2)]
      else pending = pending.slice(1)
    }
    if (off) void beginTeach('That was not the turn shown, so the guide has looked again from here.')
    else if (!pending.length) void beginTeach()
    else setTeach({ ...t, pending })
  }

  /** After an Undo: look again, if the guide is up. */
  const reteach = () => {
    if (teachRef.current) void beginTeach()
  }

  return { teach, beginTeach, stopTeach, followTeach, reteach }
}
