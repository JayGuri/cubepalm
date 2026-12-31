import type { PuzzleState } from '../PuzzlePlugin'
import { CUBE3_COLORS, slotId, type Face } from './geometry'
import { faceletColors } from './sync'

// The cube in words, for someone who cannot see the canvas it is drawn on.

const FACE_NAME: [Face, string][] = [
  ['U', 'Top'],
  ['F', 'Front'],
  ['R', 'Right'],
  ['B', 'Back'],
  ['L', 'Left'],
  ['D', 'Bottom'],
]

export const COLOUR_NAME: Record<string, string> = {
  [CUBE3_COLORS.U]: 'white',
  [CUBE3_COLORS.D]: 'yellow',
  [CUBE3_COLORS.F]: 'green',
  [CUBE3_COLORS.B]: 'blue',
  [CUBE3_COLORS.R]: 'red',
  [CUBE3_COLORS.L]: 'orange',
}

// Where each sticker of a face sits, reading the face as you would looking straight at it: rows from
// the top, each from the left. (The top is seen with the front towards you, and so is the bottom.)
const SLOT: Record<Face, (row: number, col: number) => [number, number, number]> = {
  U: (r, c) => [c, 1, r],
  D: (r, c) => [c, -1, -r],
  F: (r, c) => [c, -r, 1],
  B: (r, c) => [-c, -r, -1],
  R: (r, c) => [1, -r, -c],
  L: (r, c) => [-1, -r, c],
}
const THREE = [-1, 0, 1]

/**
 * One line per face: "Front: green, all of it" or "Front: green white red / ...".
 * `shown` is the colour a sticker is drawn in, where that is not its own (the
 * lessons hold the cube the other way up by recolouring it).
 */
export function describeCube(state: PuzzleState, shown: (hex: string) => string = (hex) => hex): string[] {
  const colours = faceletColors(state)
  return FACE_NAME.map(([face, name]) => {
    const rows = THREE.map((r) => THREE.map((c) => COLOUR_NAME[shown(colours.get(slotId(SLOT[face](r, c)))![face])]))
    const all = rows.flat()
    if (all.every((colour) => colour === all[0])) return `${name}: ${all[0]}, all of it.`
    return `${name}: ${rows.map((row) => row.join(' ')).join('; ')}.`
  })
}
