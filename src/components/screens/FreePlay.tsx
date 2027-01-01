import { Alg } from 'cubing/alg'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { GuidePanel, HandsKey, SignsHud } from '../HandsGuide'
import { LessonPanel } from '../LessonPanel'
import { PuzzleCanvas } from '../PuzzleCanvas'
import { PageLoader } from '../shell/Faces'
import { SolutionPlayer } from '../SolutionPlayer'
import { BUTTON, KEY_SURFACE, STICKER, WELL } from './play/buttonStyles'
import { CameraPanel } from './play/CameraPanel'
import { FaceGlyph } from './play/FaceGlyph'
import { LockBadge, PlayHeader, type InputMode } from './play/PlayHeader'
import { MovePad } from './play/MovePad'
import { ScrambleDialog } from './play/ScrambleDialog'
import { PlayActions } from './play/PlayActions'
import { SolvedBurst } from './play/SolvedBurst'
import { MouseTips, TipsButton } from './play/PlayTips'
import { onPhone, useTips } from './play/useTips'
import { useGuideState } from './play/useGuideState'
import { useHandSigns } from './play/useHandSigns'
import { useMoveQueue } from './play/useMoveQueue'
import { useSolutionPlayback } from './play/useSolutionPlayback'
import { useSolveSession } from './play/useSolveSession'
import { useTeachGuide } from './play/useTeachGuide'
import { useUsageLogging } from './play/useUsageLogging'
import { lessonById, lessonIndex } from '../../core/academy/lessons'
import { stageDone, stageProgress } from '../../core/academy/stages'
import { practicePosition } from '../../core/academy/teach/practice'
import { describeCube } from '../../core/puzzles/cube3/describe'
import { movesFromAlg } from '../../core/puzzles/cube3/logic'
import { scrambleFromParam } from '../../core/puzzles/scrambleText'
import { DEFAULT_THRESHOLDS } from '../../core/gestures/GestureRecognizer'
import { moveFromKey } from '../../core/gestures/KeyboardAdapter'
import { LAYER_SLICE } from '../../core/gestures/signGestures'
import { createGuide, expandSteps, followMove, invertStep } from '../../core/solvers/solveGuide'
import { useHandGestures } from '../../core/gestures/useHandGestures'
import type { Move, PuzzleId } from '../../core/puzzles/PuzzlePlugin'
import { loadAttempt, saveAttempt } from '../../state/attempt'
import { usePuzzleStore } from '../../state/puzzleStore'
import { getSolverError, getSolverStatus, quarterTurns, retrySolver, subscribeSolverStatus } from '../../core/solvers/kociemba'
import { useAcademyStore } from '../../state/academyStore'
import { TURN_MS, useSettingsStore } from '../../state/settingsStore'
import { recordUsage, type InputMethod } from '../../state/usageLog'
import { applyColorblindPaletteToColors } from '../../core/puzzles/colorblindPalette'

// Each place wears its face's colour: the 3x3 green, the Mirror Cube blue, a lesson orange.
// The Mirror Cube has no colours, so its unsolved face is uneven shades of its one colour.
const MIRROR_SHADES = ['#c9d6f2', '#8eaaf0', '#3d64b8', '#a9bdf0', '#4a73cf', '#d9e2f5', '#6f93e6', '#2f4f99']
const FACE_OF = {
  cube3: { colour: STICKER.green, bg: 'bg-sticker-green' },
  mirror: { colour: STICKER.blue, bg: 'bg-sticker-blue', mixed: MIRROR_SHADES },
  lesson: { colour: STICKER.orange, bg: 'bg-sticker-orange' },
}

// The slot of each face's centre on the cube, for the colour it shows.
const CENTRE_SLOTS: [string, string][] = [
  ['R', 'cube3-slot-1_0_0'],
  ['L', 'cube3-slot--1_0_0'],
  ['U', 'cube3-slot-0_1_0'],
  ['D', 'cube3-slot-0_-1_0'],
  ['F', 'cube3-slot-0_0_1'],
  ['B', 'cube3-slot-0_0_-1'],
]

// The Academy holds the cube with white at the bottom. That is the same cube
// turned over, so only the colours shown change: white and yellow trade
// places, and so do green and blue.
const FLIP_COLORS: Record<string, string> = {
  '#FFFFFF': '#FFD500',
  '#FFD500': '#FFFFFF',
  '#009E60': '#0051BA',
  '#0051BA': '#009E60',
}

export function FreePlay({ lessonId }: { lessonId?: string } = {}) {
  const { puzzleId: routePuzzleId = 'cube3' } = useParams<{ puzzleId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const lesson = lessonId ? lessonById(lessonId) : undefined
  const puzzleId = lesson ? 'cube3' : routePuzzleId
  const { plugin, state, moveHistory, status, error } = usePuzzleStore()
  const { load, applyMove, reset, undo, isSolved, markStart, resetToStart } = usePuzzleStore()
  const startLength = usePuzzleStore((s) => s.startLength)
  const defaultInputMode = useSettingsStore((s) => s.defaultInputMode)
  const colorblindPalette = useSettingsStore((s) => s.colorblindPalette)
  const baseTurnMs = TURN_MS[useSettingsStore((s) => s.turnSpeed)]

  const [inputMode, setInputMode] = useState<InputMode>(defaultInputMode)
  // Hands mode always shows its gesture key until dismissed: there is no
  // other way for a first-time user to discover the vocabulary.
  const [showHandsHelp, setShowHandsHelp] = useState(!lessonId && !onPhone())
  const tips = useTips()
  // No keyboard to press R U F L D B on: offer the turns as buttons.
  const [touchScreen] = useState(() => window.matchMedia('(pointer: coarse)').matches)
  // One lock for every input: the header button, Space, or a held fist.
  const [cameraLocked, setCameraLocked] = useState(false)
  const toggleCameraLock = () => setCameraLocked((v) => !v)

  // Set once the cube on screen is the one this screen asked for, with any saved attempt back on it.
  const [settled, setSettled] = useState(false)
  // Read before anything here can write over it.
  const [saved] = useState(() => (lessonId ? null : loadAttempt(puzzleId as PuzzleId)))
  const resumeRef = useRef(() => {})
  useEffect(() => {
    let current = true
    void load(puzzleId as PuzzleId).then(() => {
      if (!current || usePuzzleStore.getState().status !== 'ready') return
      resumeRef.current()
      setSettled(true)
    })
    return () => {
      current = false
    }
  }, [load, puzzleId])

  // Mouse and keyboard must keep working while the camera is active (spec 8.6),
  // so the hook only runs at all when the user has switched to hand control.
  const gestures = useHandGestures({ enabled: inputMode === 'hands', thresholds: DEFAULT_THRESHOLDS })

  const solved = status === 'ready' && isSolved()
  const face = lesson ? FACE_OF.lesson : puzzleId === 'mirror' ? FACE_OF.mirror : FACE_OF.cube3

  // Each face's centre colour as the cube shows it (lessons turn it over, the colour-blind
  // palette swaps hues), for the turn keys and the scramble keys. Slice turns move centres,
  // so the pad reads them from the cube; the dialog always starts from a solved cube.
  const shown = useCallback(
    (hex: string) => {
      const c = lesson ? (FLIP_COLORS[hex] ?? hex) : hex
      return colorblindPalette ? applyColorblindPaletteToColors({ c }).c : c
    },
    [lesson, colorblindPalette],
  )
  const centreColours = useMemo(() => {
    if (!plugin || !state || plugin.id !== 'cube3') return null
    const all = plugin.faceletColors(state)
    return Object.fromEntries(CENTRE_SLOTS.map(([f, slot]) => [f, shown(all.get(slot)?.[f] ?? '#000000')]))
  }, [plugin, state, shown])
  const inWords = useMemo(
    () => (plugin?.id === 'cube3' && state ? describeCube(state, (hex) => (lesson ? (FLIP_COLORS[hex] ?? hex) : hex)) : null),
    [plugin, state, lesson],
  )
  const solvedColours = useMemo(
    () => (plugin?.id === 'cube3' ? Object.fromEntries(Object.entries(plugin.colorScheme).map(([f, hex]) => [f, shown(hex)])) : null),
    [plugin, shown],
  )

  const signsActive = inputMode === 'hands'
  const { cameraFeed, heldSigns, lockHoldProgress } = useHandSigns({
    active: signsActive,
    feed: gestures.feed,
    onTurn: (move) => userMove(move, 'hands'),
    onToggleLock: toggleCameraLock,
  })

  // Every turn -- drag, gesture, key, scramble, solve -- waits in this one queue.
  const { animatingMove, busy, busyRef, setBusy: setBusyBoth, generationRef: queueGenRef, handleAnimationComplete, drainQueue, enqueueMoves, dropLastQueued, flushQueue } = useMoveQueue()
  const [queueError, setQueueError] = useState<string | null>(null)

  // --- Counters ------------------------------------------------------------
  const { scrambleLength, scrambleText, ranked, moveCount, assisted, timer, best, newBest, elapsed, startSession, resumeSession, countMove, uncountMove, markAssisted, checkFinish } =
    useSolveSession(puzzleId)

  const player = useSolutionPlayback({ drainQueue, enqueueMoves, countMove, checkFinish })
  const { solution, solveStatus, closeSolution } = player

  // --- Academy lessons ---------------------------------------------------------
  const completeLesson = useAcademyStore((s) => s.complete)
  const [caseIndex, setCaseIndex] = useState(0)
  const [lessonNote, setLessonNote] = useState<string | null>(null)
  const [lessonDone, setLessonDone] = useState(false)
  // The practice position was played as a demo. That shows the way but is not
  // a completion: the player still has to do it.
  const [watched, setWatched] = useState(false)
  const ownTurns = moveHistory.length - startLength

  // Put the cube in a lesson's practice position (not animated).
  const setupCase = (i: number, setup?: string) => {
    if (!lesson) return
    stopGuide()
    stopTeach()
    setLessonNote(null)
    setLessonDone(false)
    setWatched(false)
    flushQueue()
    reset()
    const start = setup ?? lesson.cases[i]?.setup
    if (start) for (const m of movesFromAlg(new Alg(start))) applyMove(m)
    // The practice position is where the lesson starts: Undo stops here.
    markStart()
    setCaseIndex(i)
    setRandomSetup(setup ?? null)
  }

  // A fresh, random position for this lesson (case number 0: none of the fixed ones).
  const newPosition = () => {
    if (lesson?.goal) setupCase(-1, practicePosition(lesson.id))
  }

  const [randomSetup, setRandomSetup] = useState<string | null>(null)
  const { teach, beginTeach, stopTeach, followTeach, reteach } = useTeachGuide(lesson, drainQueue, setLessonNote)

  const checkLesson = () => {
    if (!lesson) return
    const { state: now, moveHistory: history } = usePuzzleStore.getState()
    if (!now) return
    const met = lesson.goal ? stageDone(lesson.goal, now) : history.length - usePuzzleStore.getState().startLength >= 4
    if (met) {
      stopTeach()
      setLessonDone(true)
      completeLesson(lesson.id)
    }
  }

  useEffect(() => {
    if (lesson && status === 'ready') setupCase(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.id, plugin, status])

  // The numbers behind the lesson's progress bar: how many pieces are right.
  const lessonProgress =
    lesson && state
      ? lesson.goal
        ? stageProgress(lesson.goal, state)
        : { done: Math.min(moveHistory.length - startLength, 4), total: 4, unit: 'turns made' }
      : { done: 0, total: 1, unit: '' }

  // Play the whole practice solution as a demo, with the usual player controls.
  const watchIt = () => {
    const c = lesson?.cases[caseIndex]
    if (!lesson || !c) return
    closeSolution()
    setupCase(caseIndex)
    setWatched(true)
    player.playSolution(movesFromAlg(new Alg(c.solution)))
  }

  const showMe = () => {
    const c = lesson?.cases[caseIndex]
    if (!lesson || !c) return
    setupCase(caseIndex)
    setGuideBoth(createGuide(movesFromAlg(new Alg(c.solution))))
    setGuideStatus('following')
  }

  const solverStatus = useSyncExternalStore(subscribeSolverStatus, getSolverStatus)

  // --- Guided solve ------------------------------------------------------
  // Opt-in via "Guide me"; it shows one quarter turn at a time. A first route
  // arrives within half a second, then a deeper search keeps looking for a
  // shorter one in the background and switches to it only if the cube has not
  // moved meanwhile. As the cube gets closer to solved that search can prove
  // the route is the shortest there is, and the guide says so.
  const {
    guide,
    guideStatus,
    setGuideStatus,
    guideOptimal,
    guideRefining,
    guideRef,
    guideOptimalRef,
    guideTokenRef,
    foundRef,
    setGuideBoth,
    setOptimalBoth,
    stopGuide,
    beginSearch,
    forgetSearch,
  } = useGuideState(lesson)
  const refineGuide = beginSearch

  const startGuide = async () => {
    const p = usePuzzleStore.getState().plugin
    if (!p) return
    const token = ++guideTokenRef.current
    setGuideStatus('solving')
    setOptimalBoth(false)
    markAssisted()
    // Wait for any queued turns to land so the solver sees the real position.
    await drainQueue()
    if (token !== guideTokenRef.current) return // stopped, or the cube was replaced, while turns landed
    const { state: now, moveHistory: history } = usePuzzleStore.getState()
    if (!now) {
      stopGuide()
      return
    }
    try {
      const first = await p.solve(now, history, 'quick')
      if (token !== guideTokenRef.current) return // superseded by a newer move or stop
      // A route found while the cube sat still may already beat the quick one.
      const ready = foundRef.current?.length === history.length ? foundRef.current : null
      const steps = ready && ready.steps.length < expandSteps(first.moves).length ? ready.steps : expandSteps(first.moves)
      const g = { steps, index: 0 }
      const proven = first.optimal || Boolean(ready?.optimal && ready.steps.length === steps.length)
      setGuideBoth(g.steps.length ? g : null)
      setGuideStatus(g.steps.length ? 'following' : 'done')
      setOptimalBoth(proven)
      if (g.steps.length && !proven) refineGuide()
    } catch (e) {
      if (token === guideTokenRef.current) {
        setQueueError((e as Error).message)
        stopGuide()
      }
    }
  }

  // Every move the USER makes -- sign, key, drag -- comes through here.
  // (Scramble and Solve feed the queue directly: they aren't the user's.)
  const userMove = (move: Move, method: InputMethod = 'drag') => {
    // A scramble is being dealt: a turn now would be buried in the middle of it.
    if (busyRef.current) return
    if (player.isActive()) closeSolution()
    logTurn(move, method)
    countMove(move, true)
    followTeach(move)
    void enqueueMoves([move]).then(() => {
      checkLesson()
      checkFinish()
    })
    let g = guideRef.current
    if (!g) {
      forgetSearch()
      return
    }
    for (const step of expandSteps([move])) {
      const r = followMove(g, step)
      if (r.outcome === 'off-track') {
        if (lesson) {
          // A lesson's moves are fixed; there is nothing to re-solve.
          stopGuide()
          setLessonNote('That was not the move shown. Press Undo to take it back, then Step by step again.')
          return
        }
        // Instant recovery: undo the stray turn, then carry on with the rest of
        // the route. The background search still looks for something shorter.
        setGuideBoth({ steps: [invertStep(step), ...g.steps.slice(g.index)], index: 0 })
        setOptimalBoth(false)
        refineGuide()
        return
      }
      g = r.guide
      if (r.outcome === 'finished') {
        if (lesson) {
          stopGuide()
          return
        }
        // Don't announce "Solved!" while queued turns are still animating --
        // wait for the cube to actually land, and only celebrate if it really
        // is solved; otherwise keep guiding from wherever it ended up.
        const token = ++guideTokenRef.current
        setGuideBoth(null)
        setGuideStatus('solving')
        void drainQueue().then(() => {
          if (token !== guideTokenRef.current) return
          if (usePuzzleStore.getState().isSolved()) setGuideStatus('done')
          else void startGuide()
        })
        return
      }
    }
    setGuideBoth(g)
    // Closer to solved, the search may now be able to prove the route optimal.
    if (!guideOptimalRef.current) refineGuide()
  }

  const logTurn = useUsageLogging({ puzzleId, timer, moveCount, assisted, ranked, guideRef })

  // Stable identity, so the 3D canvas (which takes this as a prop) is not
  // re-rendered every time this screen is -- the timer alone ticks 5 times a second.
  const userMoveRef = useRef(userMove)
  userMoveRef.current = userMove
  const handleMove = useCallback((move: Move | null) => {
    if (move) userMoveRef.current(move)
  }, [])

  const handleScramble = async () => {
    if (!plugin) return
    stopGuide()
    closeSolution()
    setBusyBoth(true)
    setQueueError(null)
    try {
      flushQueue()
      reset()
      forgetSearch()
      const gen = queueGenRef.current
      const moves = await plugin.scramble()
      if (gen !== queueGenRef.current) return // the cube was replaced while the scramble was being drawn up
      startSession(quarterTurns(moves), moves.map((m) => m.alg.toString()).join(' '))
      await enqueueMoves(moves)
      if (gen !== queueGenRef.current) return
      // The scrambled cube is where this attempt starts. Undo and Reset go back
      // to it and no further; only solving it gets you a solved cube.
      markStart()
      beginSearch()
    } catch (e) {
      setQueueError((e as Error).message)
    } finally {
      setBusyBoth(false)
    }
    // No guide here on purpose: after a scramble the user solves it
    // themselves by default, and opts in with "Guide me" if they want help.
  }

  // Back to where the attempt started: the scrambled cube if there is one (the
  // counters and clock start over with it), the solved cube if not. It never
  // solves a scramble; that is what "Solve for me" is for.
  const handleReset = () => {
    stopGuide()
    closeSolution()
    // Drop turns still waiting to animate, or they would land on the reset cube.
    flushQueue()
    resetToStart()
    forgetSearch()
    if (scrambleLength === null) {
      startSession(null)
      return
    }
    startSession(scrambleLength, scrambleText, ranked)
    beginSearch()
  }

  // A scramble of the player's choosing, typed or tapped in: set up at once (no
  // dealing animation -- they asked for a position, not a show) and practised
  // like any other, except that it cannot set a best time. An empty scramble is
  // a solved cube.
  const applyCustomScramble = (notation: string[]) => {
    const plugin = usePuzzleStore.getState().plugin
    if (!plugin) return
    stopGuide()
    closeSolution()
    flushQueue()
    reset()
    forgetSearch()
    setQueueError(null)
    const moves = notation.map((n) => ({ alg: new Alg(n), snapAngleDeg: plugin.snapAngleDeg }))
    for (const m of moves) applyMove(m)
    markStart()
    if (moves.length === 0) {
      startSession(null)
      return
    }
    startSession(quarterTurns(moves), notation.join(' '), false)
    beginSearch()
  }
  const [scrambleDialogOpen, setScrambleDialogOpen] = useState(false)

  // --- An attempt survives a refresh -------------------------------------------
  resumeRef.current = () => {
    // A link with a scramble in it wins over what was here. It is used once: taken out of the
    // address, so that a refresh carries on with the attempt instead of starting it over.
    const linked = lesson ? null : searchParams.get('scramble')
    if (linked !== null) {
      setSearchParams({}, { replace: true })
      const { turns, error: problem } = scrambleFromParam(linked)
      if (!problem && turns.length > 0) return applyCustomScramble(turns)
      // What the link said is not repeated: whoever wrote it could make it say anything.
      setQueueError('The scramble in that link could not be read.')
    }
    if (!saved) return
    const moves = saved.moves.map((n) => ({ alg: new Alg(n), snapAngleDeg: 90 }))
    usePuzzleStore.getState().restore(moves, saved.startLength)
    resumeSession(saved, moves.slice(saved.startLength))
    beginSearch()
  }
  // Kept up to date with every turn, and with the clock when the page is left. Nothing is kept
  // of a solved attempt, an untouched cube, or a scramble still being dealt.
  const saveNow = () => {
    if (lesson || !settled) return
    const now = usePuzzleStore.getState()
    const worthKeeping = !busyRef.current && now.moveHistory.length > 0 && timer.end === null
    saveAttempt(
      puzzleId as PuzzleId,
      worthKeeping
        ? {
            moves: now.moveHistory.map((m) => m.alg.toString()),
            startLength: now.startLength,
            scrambleLength,
            scrambleText,
            ranked,
            assisted,
            elapsedMs: timer.start === null ? null : Date.now() - timer.start,
          }
        : null,
    )
  }
  const saveNowRef = useRef(saveNow)
  saveNowRef.current = saveNow
  useEffect(() => saveNowRef.current(), [settled, moveHistory, startLength, busy, scrambleText, assisted, timer])
  useEffect(() => {
    const onLeave = () => saveNowRef.current()
    window.addEventListener('pagehide', onLeave)
    return () => {
      window.removeEventListener('pagehide', onLeave)
      onLeave()
    }
  }, [])

  const handleUndo = () => {
    if (busyRef.current) return
    closeSolution()
    setLessonNote(null)
    // A turn still waiting to animate is newer than anything on the cube.
    let last = dropLastQueued()
    if (!last) {
      const now = usePuzzleStore.getState()
      if (now.moveHistory.length <= now.startLength) return
      last = now.moveHistory.at(-1)!
      undo()
    }
    recordUsage({ k: 'undo', at: Date.now() })
    uncountMove(last)
    checkFinish()
    reteach()
    const g = guideRef.current
    if (!g) forgetSearch()
    if (!g || lesson) return
    const taken = last.alg.toString()
    if (g.index > 0 && g.steps[g.index - 1] === taken) {
      // Undid the step just taken: show it again.
      setGuideBoth({ ...g, index: g.index - 1 })
    } else if (g.steps[g.index] === invertStep(taken)) {
      // Undid a stray turn, which was exactly the recovery step: move on.
      setGuideBoth({ ...g, index: g.index + 1 })
    } else {
      void startGuide()
    }
  }

  const handleUndoRef = useRef(handleUndo)
  handleUndoRef.current = handleUndo

  const handleSolve = async () => {
    if (!plugin || !state) return
    stopGuide()
    const token = player.beginSolving()
    markAssisted()
    setQueueError(null)
    try {
      await drainQueue()
      const { state: now, moveHistory: history } = usePuzzleStore.getState()
      const solved = await plugin.solve(now!, history, 'normal')
      if (!player.isCurrent(token)) return // stopped or superseded while thinking
      // The background search may have found something shorter while the cube sat still.
      const ready = foundRef.current?.length === history.length ? foundRef.current : null
      const better = ready && ready.steps.length < expandSteps(solved.moves).length
      const moves = better ? movesFromAlg(new Alg(ready.steps.join(' '))) : solved.moves
      const optimal = better ? ready.optimal : solved.optimal
      if (moves.length === 0) {
        closeSolution()
        return
      }
      player.playSolution(moves, optimal)
    } catch (e) {
      if (player.isCurrent(token)) {
        setQueueError((e as Error).message)
        closeSolution()
      }
    }
  }

  // Task 10.2: keyboard stays live regardless of inputMode (spec 8.6) --
  // never the ONLY path, but never disabled either.
  useEffect(() => {
    if (status !== 'ready' || !plugin) return
    const onKeyDown = (e: KeyboardEvent) => {
      // Typing in a field (the scramble box, say) is typing, not turning the cube.
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, dialog')) return
      if (((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') || e.key === 'Backspace') {
        e.preventDefault()
        handleUndoRef.current()
        return
      }
      if (e.metaKey || e.ctrlKey) return
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        if (!e.repeat) setCameraLocked((v) => !v)
        return
      }
      const move = moveFromKey(e, plugin.snapAngleDeg)
      if (!move) return
      e.preventDefault()
      // One press, one turn: a key held down repeats itself about thirty times a second.
      if (!e.repeat) userMoveRef.current(move, 'keys')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [status, plugin])

  // The guide strip or the solution player is up.
  const panelOpen = guideStatus !== 'off' || solveStatus !== 'off'
  const showMouseTips = !lesson && inputMode === 'mouse' && tips.open && !panelOpen
  // Where that panel sits. On a narrow stage, across the bottom; wider, centred
  // above the cube, or in the top-left corner in Hands mode (the camera has the
  // top-right) and on a short screen (the cube needs the room above it).
  const panelPlace = `w-full @min-[40rem]:absolute @min-[40rem]:top-0 @min-[40rem]:w-max ${
    inputMode === 'hands'
      ? '@min-[40rem]:left-0 @min-[40rem]:max-w-[calc(100%-17rem)]'
      : '@min-[40rem]:left-1/2 @min-[40rem]:max-w-full @min-[40rem]:-translate-x-1/2'
  } [@media(max-height:30rem)]:@min-[40rem]:left-0 [@media(max-height:30rem)]:@min-[40rem]:max-w-[calc(50%-6rem)] [@media(max-height:30rem)]:@min-[40rem]:translate-x-0`

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-ink text-fg">
      <PlayHeader
        lesson={lesson}
        title={plugin?.displayName ?? puzzleId}
        place={face.bg}
        inputMode={inputMode}
        onInputMode={setInputMode}
        touchScreen={touchScreen}
        cameraLocked={cameraLocked}
        onToggleLock={toggleCameraLock}
      />

      {status === 'loading' && <PageLoader label="Loading the cube" />}
      {status === 'error' && <p className="p-6 text-[#EF4444]">{error}</p>}

      {status === 'ready' && plugin && state && (
        // Stacked, except on a phone on its side: there the cube takes the full height, with the
        // turn keys and actions beside it (or, in a lesson, with the lesson on its left).
        <div
          className={`flex min-h-0 flex-1 flex-col short:grid short:overflow-y-auto short:bg-panel ${
            lesson ? 'short:grid-cols-[18rem_minmax(0,1fr)] short:grid-rows-[minmax(0,1fr)_auto]' : 'short:grid-cols-[minmax(0,1fr)_20rem] short:max-[40rem]:grid-cols-[minmax(0,1fr)_17rem] short:grid-rows-[1fr_auto_auto_1fr]'
          }`}
        >
          <div className="flex min-h-0 flex-1 flex-col md:flex-row short:contents">
          {lesson && (
            <LessonPanel
              lesson={lesson}
              index={lessonIndex(lesson.id)}
              caseNumber={caseIndex + 1}
              done={lessonDone}
              note={lessonNote ?? (watched && (!solution || solution.index >= solution.moves.length) ? 'You watched it. Press Restart position and do it yourself to finish the lesson.' : null)}
              guiding={guideStatus !== 'off' || teach !== null}
              watching={solveStatus !== 'off'}
              progress={lessonProgress}
              randomPosition={caseIndex < 0}
              teach={teach ? { step: teach.step, done: teach.total - teach.pending.length, total: teach.total } : null}
              onTeach={() => void beginTeach()}
              onStopTeach={stopTeach}
              onNewPosition={newPosition}
              signMoves={lesson.algorithm?.moves ?? lesson.cases[caseIndex]?.solution ?? ''}
              onWatch={watchIt}
              onGuide={showMe}
              onSelectCase={setupCase}
            />
          )}
          {/* Above the cube on a narrow screen the lesson scrolls inside its own box: a fade along
              its lower edge says there is more below. */}
          {lesson && (
            <div aria-hidden className="pointer-events-none relative h-0 shrink-0 md:hidden short:hidden">
              <div className="absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-panel to-transparent" />
            </div>
          )}
          <div className={`@container relative min-h-0 w-full flex-1 overflow-hidden short:bg-ink ${lesson ? 'short:col-start-2 short:row-start-1' : 'short:col-start-1 short:row-span-full'}`}>
            {/* The stage: a glow behind the cube and its shadow on the floor. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(42%_46%_at_50%_44%,rgba(76,201,240,0.10),transparent_70%),radial-gradient(30%_30%_at_62%_60%,rgba(255,213,0,0.06),transparent_70%)]"
            />
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-[calc(50%+min(33vw,25vh))] h-[6%] w-[min(60vw,26rem)] -translate-x-1/2 rounded-[50%] bg-black/55 blur-2xl" />
            <PuzzleCanvas
              plugin={plugin}
              state={state}
              onMove={handleMove}
              // The guide and the player lie along the bottom of a narrow stage: the cube moves up out of their way.
              className={`w-full h-full ${panelOpen ? '@max-[40rem]:h-[calc(100%-7.5rem)] max-[22rem]:@max-[40rem]:h-[calc(100%-6.5rem)]' : ''} ${guideStatus !== 'off' ? 'short:@max-[40rem]:h-[calc(100%-6rem)]' : ''} ${inputMode === 'hands' ? 'short:@max-[40rem]:-translate-x-12' : ''}`}
              gestureFeed={inputMode === 'hands' ? cameraFeed : null}
              colorblindPalette={colorblindPalette}
              colorRemap={lesson ? FLIP_COLORS : undefined}
              turnMs={solveStatus === 'ready' ? Math.round(baseTurnMs / player.speed) : baseTurnMs}
              animatingMove={animatingMove}
              onAnimationComplete={handleAnimationComplete}
              cameraLocked={cameraLocked}
              previewLayer={signsActive && heldSigns[0] ? LAYER_SLICE[heldSigns[0].layer] : null}
              label={`${plugin.displayName}, ${solved ? 'solved' : 'scrambled'}. Turn a layer with the keys R, U, F, L, D, B, M, E and S; hold Shift to turn it back.`}
              guideMove={guide ? guide.steps[guide.index] : (teach?.pending[0]?.replace('~', '') ?? null)}
              focusSlots={teach ? [...teach.step.focus.pieces, ...(teach.step.focus.target ? [teach.step.focus.target] : [])] : null}
            />

            {/* The cube in words. Not announced on every turn, but there to be read at any time. */}
            {inWords && (
              <div className="sr-only" data-testid="cube-in-words">
                <h2>The cube, face by face</h2>
                <ul>
                  {inWords.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* A solve you made, or a lesson you finished: once, and briefly, under everything else on the stage. */}
            {((timer.end !== null && solved) || lessonDone) && (
              <SolvedBurst key={timer.end ?? 'lesson'} colour={face.colour} label={lessonDone ? 'Lesson complete' : 'Solved'} />
            )}

            {showMouseTips && <MouseTips onClose={tips.dismiss} mirror={plugin.id === 'mirror'} touch={touchScreen} />}
            {!lesson && inputMode === 'mouse' && !tips.open && !panelOpen && <TipsButton onClick={tips.show} />}

            {inputMode === 'hands' && (
              <CameraPanel videoRef={gestures.videoRef} feed={gestures.feed} tracker={gestures.tracker} ready={gestures.ready} progress={gestures.progress} error={gestures.error} onRetry={gestures.retry} signs={heldSigns.map((h) => h.notation)} />
            )}

            {/* In Hands mode the top-left corner holds the instructions: the sign key, or the guide when it is up. */}
            {inputMode === 'hands' && !panelOpen && showHandsHelp && <HandsKey onClose={() => setShowHandsHelp(false)} />}
            {inputMode === 'hands' && !panelOpen && !showHandsHelp && (
              <button
                type="button"
                onClick={() => setShowHandsHelp(true)}
                aria-label="Show hand signs"
                data-testid="show-signs"
                className={`absolute left-3 top-3 inline-flex min-h-9 items-center rounded-lg px-3.5 text-sm font-medium transition duration-200 ease-click pointer-coarse:min-h-11 sm:left-4 sm:top-4 ${KEY_SURFACE}`}
              >
                <span className="@max-[19rem]:hidden">Show hand&nbsp;</span>
                <span className="@max-[19rem]:capitalize">signs</span>
              </button>
            )}

            {/* What sits over the bottom of the stage, stacked so nothing covers anything else: the
                signs being held, the view lock, and (on a phone) the guide or the solution player.
                On a wider screen those two are lifted out of the stack to the top. */}
            <div className="pointer-events-none absolute inset-3 z-10 flex flex-col items-center justify-end gap-2 sm:inset-4">
              {signsActive && heldSigns.length > 0 && <SignsHud signs={heldSigns} />}

              {(cameraLocked || lockHoldProgress > 0) && <LockBadge locked={cameraLocked} hold={lockHoldProgress} />}

              {guideStatus !== 'off' && (
                <GuidePanel
                  className={panelPlace}
                  guide={guide}
                  status={guideStatus}
                  onStop={stopGuide}
                  showHands={inputMode === 'hands' || (Boolean(lesson) && !touchScreen)}
                  touch={touchScreen && inputMode === 'mouse'}
                  optimal={guideOptimal}
                  refining={guideRefining}
                />
              )}

              {solveStatus !== 'off' && (
                <SolutionPlayer
                  className={panelPlace}
                  status={solveStatus}
                  moves={solution?.moves.map((m) => m.alg.toString()) ?? []}
                  index={solution?.index ?? 0}
                  playing={player.playing}
                  speed={player.speed}
                  steps={solution ? expandSteps(solution.moves).length : 0}
                  optimal={player.optimal && !lesson}
                  onPlayPause={player.togglePlaying}
                  onStep={player.stepSolution}
                  onSpeed={player.setSpeed}
                  onClose={closeSolution}
                />
              )}
            </div>
          </div>
          </div>

          {touchScreen && inputMode === 'mouse' && (
            <MovePad className={lesson ? 'short:col-start-2' : 'short:col-start-2 short:row-start-2'} block={!lesson} disabled={busy} colours={centreColours} hint={guideStatus === 'following' && guide ? guide.steps[guide.index] : null} onTurn={(notation) => userMove({ alg: new Alg(notation), snapAngleDeg: plugin.snapAngleDeg }, 'buttons')} />
          )}

          {lesson ? (
            <footer className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 bg-panel px-3 py-2.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] sm:px-6 sm:py-3 short:col-start-1 short:row-start-2 short:px-3 short:py-2">
              <div className="grid flex-1 grid-cols-[1fr_1.4fr_1.4fr] gap-1.5 sm:contents short:grid short:*:px-2">
                <button type="button" className={BUTTON} onClick={handleUndo} disabled={busy || moveHistory.length <= startLength}>
                  Undo
                </button>
                <button type="button" className={BUTTON} onClick={() => setupCase(caseIndex, caseIndex < 0 ? (randomSetup ?? '') : undefined)} disabled={busy}>
                  Restart position
                </button>
                <Link to="/learn" className={`${BUTTON} sm:order-last`}>
                  All lessons
                </Link>
              </div>
              {/* How this attempt at the lesson stands: above the keys on a phone, between them on a wider screen. */}
              <div className="order-first flex w-full justify-center sm:order-none sm:mx-auto sm:w-auto short:hidden">
                <div className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-1 text-xs sm:text-sm ${WELL}`}>
                  <span data-testid="lesson-status" className={`flex items-center gap-2 font-semibold ${lessonDone ? 'text-fg' : 'text-fg-muted'}`}>
                    <FaceGlyph mode={lessonDone ? 'solved' : 'scrambled'} colour={face.colour} />
                    {lessonDone ? 'Complete' : watched ? 'Watched' : 'In progress'}
                  </span>
                  {/* Your own turns only: not the ones that set the position up, nor a demo's. */}
                  {!watched && (
                    <>
                      <span aria-hidden className="h-4 w-px bg-white/10" />
                      <span className="tabular-nums text-fg-faint" data-testid="move-count">
                        <span className="font-semibold text-fg">{ownTurns}</span> {ownTurns === 1 ? 'move' : 'moves'}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </footer>
          ) : (
          <PlayActions
            busy={busy}
            solved={solved}
            guideActive={guideStatus !== 'off'}
            solveActive={solveStatus !== 'off'}
            canUndo={moveHistory.length > startLength}
            solverDown={solverStatus === 'failed'}
            canReset={moveHistory.length > startLength}
            ranked={ranked}
            onCustom={() => setScrambleDialogOpen(true)}
            scrambleLength={scrambleLength}
            scrambleText={scrambleText}
            moveCount={moveCount}
            timer={timer}
            elapsed={elapsed}
            assisted={assisted}
            newBest={newBest}
            best={best}
            face={face}
            onScramble={() => void handleScramble()}
            onUndo={handleUndo}
            onReset={handleReset}
            onGuide={() => void startGuide()}
            onSolve={() => void handleSolve()}
          />
          )}

          {scrambleDialogOpen && (
            <ScrambleDialog
              initial={scrambleText}
              colours={solvedColours}
              onRandom={() => plugin.scramble().then((moves) => moves.map((m) => m.alg.toString()))}
              onUse={(notation) => {
                setScrambleDialogOpen(false)
                applyCustomScramble(notation)
              }}
              onClose={() => setScrambleDialogOpen(false)}
            />
          )}

          {(error || queueError) && <p className="bg-panel px-6 pb-3 text-sm text-[#FF8A9A]">{error || queueError}</p>}
          {solverStatus === 'failed' && (
            <p className="flex flex-wrap items-center gap-3 bg-panel px-6 pb-3 text-sm text-sticker-yellow" data-testid="solver-failed">
              The solver could not start, so Scramble, Guide me and Solve for me are off. You can still turn the cube and set up a scramble of your own.
              <button type="button" className={BUTTON} onClick={() => void retrySolver().catch(() => undefined)} title={getSolverError() ?? undefined}>
                Try again
              </button>
            </p>
          )}
        </div>
      )}
    </main>
  )
}
