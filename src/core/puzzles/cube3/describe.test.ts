import { beforeAll, describe, expect, it } from 'vitest'
import { describeCube } from './describe'
import { applyAlgString, createInitialState, initCube3Logic } from './logic'

beforeAll(initCube3Logic)
const after = (alg: string) => describeCube(applyAlgString(createInitialState(), alg))

describe('the cube in words', () => {
  it('names each face of a solved cube', () => {
    expect(describeCube(createInitialState())).toEqual([
      'Top: white, all of it.',
      'Front: green, all of it.',
      'Right: red, all of it.',
      'Back: blue, all of it.',
      'Left: orange, all of it.',
      'Bottom: yellow, all of it.',
    ])
  })

  it('reads each face the way it looks from in front of it', () => {
    // R brings the front's right column to the top, and the top's to the back, where it is on the left.
    const [top, front, right, back] = after('R')
    expect(top).toBe('Top: white white green; white white green; white white green.')
    expect(front).toBe('Front: green green yellow; green green yellow; green green yellow.')
    expect(right).toBe('Right: red, all of it.')
    expect(back).toBe('Back: white blue blue; white blue blue; white blue blue.')
    // U sends the front's top row to the left, and the right's to the front.
    const turned = after('U')
    expect(turned[1]).toBe('Front: red red red; green green green; green green green.')
    expect(turned[4]).toBe('Left: green green green; orange orange orange; orange orange orange.')
    // F brings the left's right column to the top's bottom row, and the right's left column to the bottom's top row.
    const f = after('F')
    expect(f[0]).toBe('Top: white white white; white white white; orange orange orange.')
    expect(f[5]).toBe('Bottom: red red red; yellow yellow yellow; yellow yellow yellow.')
  })

  it('names the colours as drawn when a lesson recolours the cube', () => {
    expect(describeCube(createInitialState(), (hex) => (hex === '#FFFFFF' ? '#FFD500' : hex))[0]).toBe('Top: yellow, all of it.')
  })
})
