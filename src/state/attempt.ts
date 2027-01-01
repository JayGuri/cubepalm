import type { PuzzleId } from '../core/puzzles/PuzzlePlugin'
import { MAX_SCRAMBLE_TURNS } from '../core/puzzles/scrambleText'
import { LATEST_TIME } from './usageLog'

// The solve in progress, kept on this device so that a refresh, a crash or a new
// release of the app does not throw it away. A cube is the turns that made it,
// so that is all that is stored: the turns, which of them set the puzzle up, and
// how the attempt was going.

const STORAGE_KEY = 'cubepalm.attempt.v1'
/** Far more turns than anyone makes in one attempt; replaying this many still takes well under a second. */
const MAX_MOVES = 2000

export interface SavedAttempt {
  /** Every turn on the cube, scramble included, in notation. */
  moves: string[]
  /** How many of them are the scramble. */
  startLength: number
  /** The scramble's length in quarter turns; null when the cube was never scrambled. */
  scrambleLength: number | null
  scrambleText: string
  ranked: boolean
  assisted: boolean
  /** Time on the clock, in ms; null before the first turn. It does not run while the page is closed. */
  elapsedMs: number | null
}

const MOVE = /^[RLUDFBMES](2'?|')?$/
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0

/** The attempt if every part of it makes sense, or null: half a cube is worse than a fresh one. */
export function sanitizeAttempt(stored: unknown): SavedAttempt | null {
  if (!stored || typeof stored !== 'object') return null
  const s = stored as Record<string, unknown>
  if (!Array.isArray(s.moves) || s.moves.length === 0 || s.moves.length > MAX_MOVES) return null
  if (!s.moves.every((m) => typeof m === 'string' && MOVE.test(m))) return null
  if (!isCount(s.startLength) || s.startLength > s.moves.length) return null
  if (s.scrambleLength !== null && !(isCount(s.scrambleLength) && s.scrambleLength <= 2 * MAX_SCRAMBLE_TURNS)) return null
  if (typeof s.scrambleText !== 'string' || typeof s.ranked !== 'boolean' || typeof s.assisted !== 'boolean') return null
  if (s.elapsedMs !== null && !(typeof s.elapsedMs === 'number' && s.elapsedMs >= 0 && s.elapsedMs <= LATEST_TIME)) return null
  return {
    moves: s.moves as string[],
    startLength: s.startLength,
    scrambleLength: s.scrambleLength,
    scrambleText: s.scrambleText,
    ranked: s.ranked,
    assisted: s.assisted,
    elapsedMs: s.elapsedMs as number | null,
  }
}

function readAll(): Record<string, unknown> {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as unknown
    return all && typeof all === 'object' && !Array.isArray(all) ? (all as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export const loadAttempt = (puzzleId: PuzzleId): SavedAttempt | null => sanitizeAttempt(readAll()[puzzleId])

/** Remembers the attempt at this puzzle; null forgets it. */
export function saveAttempt(puzzleId: PuzzleId, attempt: SavedAttempt | null): void {
  const all = readAll()
  if (attempt) all[puzzleId] = attempt
  else if (puzzleId in all) delete all[puzzleId]
  else return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    // Storage full or blocked: the attempt just will not survive a refresh.
  }
}

/** Forgets every attempt in progress. */
export function clearAttempts(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing was stored.
  }
}
