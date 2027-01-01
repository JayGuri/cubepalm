import { useEffect, useRef } from 'react'
import { invertMoves } from '../core/academy/lessons'
import { splitMoves } from '../core/notation'
import { CssCube, type CssCubeHandle } from './CssCube'

// A small cube that puts itself in order while something loads, looking at you from one side
// after another. Given how far the load has got, it is that far solved.

const SOLUTION = "R U F' L2 D B' R' U2 F L' D' B"
const MOVES = splitMoves(SOLUTION)
const SETUP = invertMoves(SOLUTION)

export function CubeLoader({ progress, cubie = 16 }: { /** 0 to 1. Without it, the cube scrambles and solves for as long as it is shown. */ progress?: number; cubie?: number }) {
  const cube = useRef<CssCubeHandle>(null)
  const made = useRef(0)
  const due = progress === undefined ? 0 : Math.floor(progress * MOVES.length)
  useEffect(() => {
    while (made.current < due) void cube.current?.turn(MOVES[made.current++])
  }, [due])
  const room = cubie * 5.4
  return (
    <div className="grid shrink-0 place-items-center" style={{ width: room, height: room }} data-testid="cube-loader">
      <CssCube ref={cube} cubie={cubie} pace={180} orient autoplay={progress === undefined} setup={SETUP} />
    </div>
  )
}
