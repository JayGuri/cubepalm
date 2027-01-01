// Fails if the built site grows past what a phone on a slow connection should have to download.
// Sizes are gzipped kilobytes. If one is broken on purpose, raise it here and say why. `npm run check:size`
import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const kb = (path) => gzipSync(readFileSync(path)).length / 1000
const html = readFileSync('dist/index.html', 'utf8')
const first = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => `dist/${m[1]}`)
if (first.length < 2) throw new Error('No script or stylesheet found in dist/index.html; build first.')
// cubing.js ships other puzzles too; the app never loads them.
const unused = /^(puzzles-dynamic-(4x4x4|megaminx|unofficial|side-events)|puzzle-geometry)-/
const all = readdirSync('dist/assets').filter((f) => /\.(js|css)$/.test(f) && !unused.test(f))

const budgets = [
  ['Code the home page needs', first.reduce((n, f) => n + kb(f), 0), 125],
  ['All of the site’s code', all.reduce((n, f) => n + kb(`dist/assets/${f}`), 0), 700],
  ['Largest single file', Math.max(...all.map((f) => kb(`dist/assets/${f}`))), 200],
]
let over = false
for (const [what, size, limit] of budgets) {
  over ||= size > limit
  console.log(`${size > limit ? 'OVER' : 'ok  '} ${what}: ${size.toFixed(0)} kB of ${limit} kB`)
}
process.exit(over ? 1 : 0)
