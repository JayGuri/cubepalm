import { describe, expect, it } from 'vitest'
import { countedSolves, formatSolve, rollingAverage, summariseSolves } from './solveStats'
import type { SolveEvent } from './usageLog'

const solve = (ms: number, more: Partial<SolveEvent> = {}): SolveEvent => ({ k: 'solve', at: ms, ms, moves: 50, m: 'keys', help: false, ranked: true, p: 'cube3', ...more })

describe('solve statistics', () => {
  it('counts only random scrambles solved without help, on the puzzle asked about', () => {
    const events = [solve(1), solve(2, { help: true }), solve(3, { ranked: false }), solve(4, { p: 'mirror' }), solve(5, { p: undefined })]
    expect(countedSolves(events, 'cube3').map((s) => s.ms)).toEqual([1, 5])
    expect(countedSolves(events, 'mirror').map((s) => s.ms)).toEqual([4])
  })

  it('averages five by dropping the fastest and the slowest', () => {
    // 10 and 90 go; (20 + 30 + 40) / 3.
    expect(rollingAverage([30, 90, 10, 20, 40], 5)).toEqual([null, null, null, null, 30])
    // The window moves on: 30 has left, 60 has come; 10 and 90 still go.
    expect(rollingAverage([30, 90, 10, 20, 40, 60], 5).at(-1)).toBe(40)
  })

  it('keeps the best average as well as the latest, and says nothing before there are enough', () => {
    const { best, ao5, ao12 } = summariseSolves([50, 20, 20, 20, 50, 80, 80].map((ms) => solve(ms)), 'cube3')
    expect(best).toBe(20)
    expect(ao5).toEqual({ now: 50, best: 30 })
    expect(ao12).toEqual({ now: null, best: null })
    expect(summariseSolves([], 'mirror')).toEqual({ solves: [], best: null, ao5: { now: null, best: null }, ao12: { now: null, best: null } })
  })

  it('writes a time the way a stopwatch does', () => {
    expect([0, 9870, 9999, 59_999, 60_000, 62_340, 754_000].map(formatSolve)).toEqual(['0.0', '9.8', '9.9', '59.9', '1:00.0', '1:02.3', '12:34.0'])
  })
})
