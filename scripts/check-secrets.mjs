// Fails if a tracked file holds something shaped like a key, a token or a password.
// The site needs none of these, so any match is a mistake. `npm run check:secrets`
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const SHAPES = [
  /-----BEGIN [A-Z ]*PRIVATE KEY/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/,
  /\bgithub_pat_\w{20,}/,
  /\bAIza[\w-]{30,}/,
  /\bxox[abprs]-[\w-]{10,}/,
  /\bsk-[\w-]{20,}/,
  /\bnpm_[A-Za-z0-9]{30,}/,
  /\beyJ[\w-]{15,}\.eyJ/,
  /\b(password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token)\b["']?\s*[:=]\s*["'][^"'\s]{8,}["']/i,
]
const FILES = /(^|\/)(\.env(\.(?!example$).*)?|\.npmrc|id_(rsa|ed25519)|.*\.(pem|p12|pfx|key))$/

const suspicious = (text) => SHAPES.some((shape) => shape.test(text))

// It must still catch what it is for. Built from pieces, so this file does not catch itself.
for (const bait of ['AKIA' + 'A'.repeat(16), 'ghp_' + 'a'.repeat(36), 'api_key' + ' = "' + 'z'.repeat(12) + '"']) assert(suspicious(bait), bait)
assert(!suspicious('const token = ++guideToken.current'))
assert(FILES.test('.env.local') && FILES.test('a/server.key') && !FILES.test('.env.example') && !FILES.test('src/keyboard.ts'))

const found = []
for (const file of execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)) {
  if (FILES.test(file)) found.push(`${file}: a file of this kind should never be committed`)
  readFileSync(file, 'latin1')
    .split('\n')
    .forEach((line, i) => suspicious(line) && found.push(`${file}:${i + 1}`))
}
if (found.length) {
  console.error(`Possible secrets (the values are not printed):\n${found.join('\n')}`)
  process.exit(1)
}
console.log('No secrets in tracked files.')
