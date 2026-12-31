import type { PuzzleId } from '../core/puzzles/PuzzlePlugin'
import type { SolveEvent, UsageEvent } from './usageLog'

// What a player's own solves add up to. Only solves that count: a random scramble, no help.

/** This puzzle's solves that count, oldest first. (Solves logged before the log named the puzzle were nearly all 3x3s, and are taken as such.) */
export function countedSolves(events: UsageEvent[], puzzle: PuzzleId): SolveEvent[] {
  return events.filter((e): e is SolveEvent => e.k === 'solve' && e.ranked && !e.help && (e.p ?? 'cube3') === puzzle)
}

/**
 * The average cubers use: of these times, the fastest and the slowest are left out
 * and the rest averaged, so one lucky or ruined solve does not decide it.
 */
function trimmedMean(times: number[]): number {
  const middle = [...times].sort((a, b) => a - b).slice(1, -1)
  return middle.reduce((sum, t) => sum + t, 0) / middle.length
}

/** The average of `n` as it stood after each solve; null until there have been `n`. */
export function rollingAverage(times: number[], n: number): (number | null)[] {
  return times.map((_, i) => (i + 1 < n ? null : trimmedMean(times.slice(i + 1 - n, i + 1))))
}

export interface SolveSummary {
  solves: SolveEvent[]
  best: number | null
  /** The latest average of 5 and of 12, and the best there has been of each. */
  ao5: { now: number | null; best: number | null }
  ao12: { now: number | null; best: number | null }
}

export function summariseSolves(events: UsageEvent[], puzzle: PuzzleId): SolveSummary {
  const solves = countedSolves(events, puzzle)
  const times = solves.map((s) => s.ms)
  const average = (n: number) => {
    const all = rollingAverage(times, n).filter((a) => a !== null)
    return { now: all.at(-1) ?? null, best: all.length ? Math.min(...all) : null }
  }
  return { solves, best: times.length ? Math.min(...times) : null, ao5: average(5), ao12: average(12) }
}

/** 62340 is "1:02.3" and 9870 is "9.8": cut to the tenth, as a stopwatch does, never rounded up. */
export function formatSolve(ms: number): string {
  const tenths = Math.floor(ms / 100)
  const minutes = Math.floor(tenths / 600)
  const rest = ((tenths % 600) / 10).toFixed(1)
  return minutes ? `${minutes}:${rest.padStart(4, '0')}` : rest
}
