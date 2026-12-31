import { describe, expect, it } from 'vitest'
import { sanitizeAttempt, type SavedAttempt } from './attempt'

const good: SavedAttempt = { moves: ['R', "U'", 'F2', "M2'"], startLength: 3, scrambleLength: 4, scrambleText: "R U' F2", ranked: true, assisted: false, elapsedMs: 1200 }

describe('a saved attempt', () => {
  it('comes back as it was stored', () => {
    expect(sanitizeAttempt(JSON.parse(JSON.stringify(good)))).toEqual(good)
    const unscrambled = { ...good, startLength: 0, scrambleLength: null, elapsedMs: null }
    expect(sanitizeAttempt(unscrambled)).toEqual(unscrambled)
  })

  it('is dropped whole if any part of it is wrong', () => {
    const broken: unknown[] = [
      null,
      'text',
      {},
      { ...good, moves: [] },
      { ...good, moves: ['R', 'Q'] },
      { ...good, moves: ['R', 7] },
      { ...good, moves: ['RU'] },
      { ...good, moves: Array(2001).fill('R') },
      { ...good, startLength: 5 },
      { ...good, startLength: -1 },
      { ...good, scrambleLength: 'four' },
      { ...good, ranked: 1 },
      { ...good, elapsedMs: -5 },
      { ...good, elapsedMs: '1200' },
    ]
    for (const b of broken) expect(sanitizeAttempt(b), JSON.stringify(b)?.slice(0, 80)).toBeNull()
  })
})
