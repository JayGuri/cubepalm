import { useLayoutEffect, useRef, useState } from 'react'
import { formatSolve, rollingAverage, type SolveSummary } from '../../state/solveStats'
import { METHOD_NAME } from '../../state/usageLog'

// One puzzle's solves: the four numbers cubers go by, every recent time as a dot
// with the average of five drawn through them, and the latest ones in a table.
// The colours are the page's own: white for the line that matters, grey for the rest.

const SHOWN = 50
const HEIGHT = 170
const PAD = { left: 44, right: 12, top: 12, bottom: 22 }
const LINE = '#F4F5F8'
const DOT = '#7F818B'
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })

/** A round step that cuts the axis into two to five parts. */
function axisStep(maxMs: number): number {
  const steps = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600].map((s) => s * 1000)
  return steps.find((s) => maxMs / s <= 5) ?? Math.ceil(maxMs / 5 / 3_600_000) * 3_600_000
}
const axisLabel = (ms: number) => (ms < 60_000 ? `${ms / 1000}s` : `${Math.floor(ms / 60_000)}:${String((ms / 1000) % 60).padStart(2, '0')}`)

function Figure({ label, value, best }: { label: string; value: number | null; best?: number | null }) {
  return (
    <div className="plastic rounded-2xl px-4 py-3 sm:px-5 sm:py-4">
      <dt className="text-sm text-fg-faint">{label}</dt>
      <dd className="font-display mt-0.5 text-2xl font-extrabold tabular-nums">{value === null ? '–' : formatSolve(value)}</dd>
      {best !== undefined && <dd className="text-sm tabular-nums text-fg-faint">{best === null ? 'not enough yet' : `best ${formatSolve(best)}`}</dd>}
    </div>
  )
}

function Chart({ summary }: { summary: SolveSummary }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [at, setAt] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const first = Math.max(0, summary.solves.length - SHOWN)
  const times = summary.solves.map((s) => s.ms)
  const averages = rollingAverage(times, 5).slice(first)
  const shown = times.slice(first)
  const step = axisStep(Math.max(...shown))
  const top = Math.ceil(Math.max(...shown) / step) * step
  const x = (i: number) => PAD.left + (i / (shown.length - 1)) * (width - PAD.left - PAD.right)
  const y = (ms: number) => PAD.top + (1 - ms / top) * (HEIGHT - PAD.top - PAD.bottom)
  const line = averages.flatMap((a, i) => (a === null ? [] : [`${x(i).toFixed(1)},${y(a).toFixed(1)}`])).join(' ')
  const point = at === null ? null : { time: shown[at], average: averages[at], number: first + at + 1 }

  return (
    <div className="plastic mt-3 rounded-2xl p-4 sm:p-5">
      <div className="flex min-h-6 flex-wrap items-center gap-x-5 gap-y-1 text-sm text-fg-muted">
        {point ? (
          <span className="tabular-nums" data-testid="solve-readout">
            Solve {point.number}: <b className="text-fg">{formatSolve(point.time)}</b>
            {point.average !== null && <>, average of 5 {formatSolve(point.average)}</>}
          </span>
        ) : (
          <>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: DOT }} /> One solve
            </span>
            {line && (
              <span className="inline-flex items-center gap-2">
                <span aria-hidden className="h-0.5 w-5 rounded-full" style={{ background: LINE }} /> Average of 5
              </span>
            )}
          </>
        )}
      </div>
      <div ref={box} className="mt-2">
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`The last ${shown.length} solve times, from ${formatSolve(shown[0])} to ${formatSolve(shown.at(-1)!)}. The latest are in the table below.`}
          className="block touch-pan-y"
          data-testid="solve-chart"
          onPointerMove={(e) => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left
            const i = Math.round(((px - PAD.left) / (width - PAD.left - PAD.right)) * (shown.length - 1))
            setAt(Math.max(0, Math.min(shown.length - 1, i)))
          }}
          onPointerLeave={() => setAt(null)}
        >
          {width > 0 && (
            <>
              {Array.from({ length: top / step + 1 }, (_, i) => i * step).map((ms) => (
                <g key={ms}>
                  <line x1={PAD.left} x2={width - PAD.right} y1={y(ms)} y2={y(ms)} stroke="#2C2E35" />
                  <text x={PAD.left - 8} y={y(ms)} textAnchor="end" dominantBaseline="central" fill="#9C9AA3" fontSize={12} className="tabular-nums">
                    {axisLabel(ms)}
                  </text>
                </g>
              ))}
              {at !== null && <line x1={x(at)} x2={x(at)} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke="#5A5C66" />}
              {shown.map((ms, i) => (
                <circle key={i} cx={x(i)} cy={y(ms)} r={i === at ? 5.5 : 4} fill={i === at ? LINE : DOT} stroke="#1B1C21" strokeWidth={1.5} />
              ))}
              {line && <polyline points={line} fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />}
              <text x={PAD.left} y={HEIGHT - 4} fill="#9C9AA3" fontSize={12}>
                {first === 0 ? 'First solve' : `Solve ${first + 1}`}
              </text>
              <text x={width - PAD.right} y={HEIGHT - 4} textAnchor="end" fill="#9C9AA3" fontSize={12}>
                Latest
              </text>
            </>
          )}
        </svg>
      </div>
    </div>
  )
}

export function SolveHistory({ name, summary }: { name: string; summary: SolveSummary }) {
  const latest = summary.solves.map((s, i) => ({ ...s, number: i + 1 })).slice(-10).reverse()
  return (
    <section aria-label={`${name} solves`} className="mt-6" data-testid="solve-history">
      <h3 className="font-display text-lg font-bold">{name}</h3>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="plastic rounded-2xl px-4 py-3 sm:px-5 sm:py-4">
          <dt className="text-sm text-fg-faint">Solves</dt>
          <dd className="font-display mt-0.5 text-2xl font-extrabold tabular-nums">{summary.solves.length}</dd>
        </div>
        <Figure label="Best" value={summary.best} />
        <Figure label="Average of 5" value={summary.ao5.now} best={summary.ao5.best} />
        <Figure label="Average of 12" value={summary.ao12.now} best={summary.ao12.best} />
      </dl>
      {/* One dot says no more than the number above it. */}
      {summary.solves.length > 1 && <Chart summary={summary} />}
      <div className="plastic mt-3 overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-sm" data-testid="solve-table">
          <caption className="sr-only">The latest {latest.length} solves, newest first</caption>
          <thead className="text-fg-faint">
            <tr>
              <th scope="col" className="px-4 py-3 font-normal sm:px-5">Solve</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Time</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Moves</th>
              <th scope="col" className="px-3 py-3 font-normal max-sm:hidden">Mostly with</th>
              <th scope="col" className="px-4 py-3 text-right font-normal sm:px-5">Date</th>
            </tr>
          </thead>
          <tbody className="pg-seams tabular-nums">
            {latest.map((s) => (
              <tr key={s.number}>
                <th scope="row" className="px-4 py-2.5 font-normal text-fg-faint sm:px-5">{s.number}</th>
                <td className="px-3 py-2.5 text-right font-bold">
                  {s.ms === summary.best && <span className="mr-2 font-normal text-fg-faint">best</span>}
                  {formatSolve(s.ms)}
                </td>
                <td className="px-3 py-2.5 text-right">{s.moves}</td>
                <td className="px-3 py-2.5 max-sm:hidden">{METHOD_NAME[s.m]}</td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap sm:px-5">{day.format(s.at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
