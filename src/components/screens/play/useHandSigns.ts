import { useEffect, useRef, useState } from 'react'
import { createFistLockState, fistLockProgress, stepFistLock } from '../../../core/gestures/fistLock'
import { DEFAULT_THRESHOLDS, type GestureEvent } from '../../../core/gestures/GestureRecognizer'
import type { LandmarkFrame } from '../../../core/gestures/landmarks'
import { activeSigns, createSignState, stepSigns, type ActiveSign } from '../../../core/gestures/signGestures'
import { createSmoother, signOptions } from '../../../core/gestures/signReading'
import { createGestureFeed, type useHandGestures } from '../../../core/gestures/useHandGestures'
import type { Move } from '../../../core/puzzles/PuzzlePlugin'
import { useSettingsStore } from '../../../state/settingsStore'

interface Options {
  active: boolean
  feed: ReturnType<typeof useHandGestures>['feed']
  onTurn: (move: Move) => void
  onToggleLock: () => void
}

/**
 * Per camera frame: the fist lock and the sign recognizer, whose turns go
 * through the same animated move queue as every other input. All of it runs
 * outside React; state is only set when something on screen changes (the ring
 * around a held sign advances in a dozen steps, not twenty-five times a second).
 */
export function useHandSigns({ active, feed, onTurn, onToggleLock }: Options) {
  const swapHands = useSettingsStore((s) => s.swapHands)
  const signReading = useSettingsStore((s) => s.signReading)
  const fistLockRef = useRef(createFistLockState())
  const [lockHoldProgress, setLockHoldProgress] = useState(0)
  const signsRef = useRef(createSignState())
  const [heldSigns, setHeldSigns] = useState<ActiveSign[]>([])
  const heldKeyRef = useRef('')
  const [cameraFeed] = useState(createGestureFeed)

  // Precise reading smooths the landmarks first; the filter remembers the last
  // frames, so it lives across them and is rebuilt when the setting changes.
  const smoothing = useRef<ReturnType<typeof createSmoother> | null>(null)
  useEffect(() => {
    smoothing.current = signReading === 'precise' ? createSmoother() : null
  }, [signReading, active])

  const onFrame = (f: LandmarkFrame, events: GestureEvent[]) => {
    const lock = stepFistLock(fistLockRef.current, f, DEFAULT_THRESHOLDS.fist)
    fistLockRef.current = lock.next
    if (lock.toggled) onToggleLock()
    const hold = Math.round(fistLockProgress(lock.next, f.timestampMs) * 20) / 20
    setLockHoldProgress((prev) => (prev === hold ? prev : hold))

    const opts = signOptions(signReading, swapHands)
    const r = stepSigns(signsRef.current, smoothing.current ? smoothing.current(f) : f, opts)
    signsRef.current = r.next
    for (const e of r.events) onTurn(e.move)
    const held = activeSigns(r.next, f.timestampMs, opts).map((s) => ({ ...s, progress: Math.round(s.progress * 12) / 12 }))
    const key = held.map((s) => `${s.hand}${s.notation}${s.fired}${s.progress}`).join('|')
    if (key !== heldKeyRef.current) {
      heldKeyRef.current = key
      setHeldSigns(held)
    }

    // Only camera orbit/zoom reach the canvas, and orbit is held while a sign
    // is up -- a three-finger sign can read as an "open" hand, and holding it
    // must not drift the camera.
    const signUp = Boolean(r.next.hands.Left.current || r.next.hands.Right.current)
    const forCamera = events.filter((e) => e.type === 'ZOOM' || (e.type === 'ORBIT' && !signUp))
    if (forCamera.length > 0) cameraFeed.emit(f, forCamera)
  }
  const onFrameRef = useRef(onFrame)
  onFrameRef.current = onFrame
  useEffect(() => {
    if (!active) return
    return feed.subscribe((f, events) => onFrameRef.current(f, events))
  }, [feed, active])

  useEffect(() => {
    signsRef.current = createSignState()
    heldKeyRef.current = ''
    setHeldSigns([])
    setLockHoldProgress(0)
  }, [active])

  return { cameraFeed, heldSigns, lockHoldProgress }
}
