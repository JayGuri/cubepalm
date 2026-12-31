import { useEffect, useRef, useState } from 'react'
import type { Move } from '../../../core/puzzles/PuzzlePlugin'
import type { PlaybackSpeed } from '../../SolutionPlayer'

interface Solution {
  moves: Move[]
  index: number
}

interface Cube {
  drainQueue: () => Promise<unknown>
  enqueueMoves: (moves: Move[]) => Promise<unknown>
  countMove: (move: Move, own: boolean) => void
  checkFinish: () => void
}

// "Solve for me" finds a solution, then plays it back where it can be paused,
// stepped through either way and sped up. A lesson's demo uses the same player.
export function useSolutionPlayback({ drainQueue, enqueueMoves, countMove, checkFinish }: Cube) {
  const [solution, setSolutionState] = useState<Solution | null>(null)
  const solutionRef = useRef<Solution | null>(null)
  const [solveStatus, setSolveStatus] = useState<'off' | 'solving' | 'ready'>('off')
  const tokenRef = useRef(0)
  const activeRef = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<PlaybackSpeed>(1)
  const [optimal, setOptimal] = useState(false)
  const setSolution = (next: Solution | null) => {
    solutionRef.current = next
    setSolutionState(next)
  }

  const closeSolution = () => {
    tokenRef.current++
    activeRef.current = false
    setPlaying(false)
    setSolution(null)
    setSolveStatus('off')
  }

  /** Shows that a solution is being looked for. The token it returns goes stale if the search is stopped or superseded. */
  const beginSolving = () => {
    closeSolution()
    activeRef.current = true
    setSolveStatus('solving')
    return tokenRef.current
  }

  const playSolution = (moves: Move[], isOptimal = false) => {
    activeRef.current = true
    setOptimal(isOptimal)
    setSolution({ moves, index: 0 })
    setSolveStatus('ready')
    setPlaying(true)
  }

  // Count the move first, then play it: pausing at any instant leaves the
  // index and the cube in agreement.
  const playNext = (s: Solution) => {
    setSolution({ ...s, index: s.index + 1 })
    countMove(s.moves[s.index], false)
    void enqueueMoves([s.moves[s.index]]).then(checkFinish)
  }

  useEffect(() => {
    if (!playing) return
    let alive = true
    void (async () => {
      await drainQueue()
      if (!alive) return
      const s = solutionRef.current
      if (!s || s.index >= s.moves.length) {
        setPlaying(false)
        return
      }
      playNext(s)
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, solution?.index])

  const stepSolution = (direction: 1 | -1) => {
    const s = solutionRef.current
    if (!s || playing) return
    if (direction === 1 && s.index < s.moves.length) {
      playNext(s)
    } else if (direction === -1 && s.index > 0) {
      const m = s.moves[s.index - 1]
      const back = { alg: m.alg.invert(), snapAngleDeg: m.snapAngleDeg }
      setSolution({ ...s, index: s.index - 1 })
      countMove(back, false)
      void enqueueMoves([back])
    }
  }

  return {
    solution,
    solveStatus,
    playing,
    speed,
    optimal,
    setSpeed,
    togglePlaying: () => setPlaying((v) => !v),
    stepSolution,
    closeSolution,
    beginSolving,
    playSolution,
    isCurrent: (token: number) => token === tokenRef.current,
    isActive: () => activeRef.current,
  }
}
