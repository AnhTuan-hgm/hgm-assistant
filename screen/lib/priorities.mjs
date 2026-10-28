import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { CLAUDE_BIN, HUB_ROOT, askOnceArgs } from './brain.mjs'

/**
 * Sophia's order for his to-do (AnhTuan's Loom, 2026-10-28: "a lot of people want to talk to me ... Sophia, can you set
 * priorities ... what should I focus first?"): a one-shot Sophia puts the lines of lib/todo.mjs in the order he should
 * take them and merges the ones that are the same job. Kept in one small file with the keys it ordered; the list is
 * ordered again when it changed, at most every 5 minutes, in the background (the page asks again).
 */
const file = () => process.env.PRIORITIES_FILE ?? path.join(os.homedir(), '.hgm-screen', 'priorities.json')
// ponytail: one ordering per 5 minutes at most, however fast the list moves; lines that came after it go at the end.
const GAP_MS = 5 * 60_000

export function prioritiesPrompt(items) {
  return [
    'Put the lines of his to-do below in the order AnhTuan should take them now, and merge lines that are the same job',
    '(the same card, or the same question from two teammates). Answer from this list alone; do not look anything up.',
    'First what unblocks a client or a teammate waiting on him, then what is late; a tap on Run or Send is quick, so it',
    "comes early when it unblocks something. A line about a client site's booking or money flow is for Leshan, not him: say so.",
    'His to-do, one line each as key | who | what:',
    ...items.map((i) => `${i.key} | ${i.name} | ${i.text.replace(/\s+/g, ' ').slice(0, 400)}`),
    'Answer with only a JSON array, the first thing to do first, every key exactly once:',
    '[{"keys": ["a key", "..."], "title": "what he does, a few words", "why": "one short sentence"}]',
  ].join('\n')
}

/** The groups in Sophia's answer, cleaned: only keys that were asked about, each once; [] when there is none. */
export function parsePriorities(text, keys) {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end < start) return []
  const known = new Set(keys)
  const used = new Set()
  try {
    const list = JSON.parse(text.slice(start, end + 1))
    if (!Array.isArray(list)) return []
    return list
      .map((g) => ({
        keys: (Array.isArray(g?.keys) ? g.keys : []).filter((k) => known.has(k) && !used.has(k) && used.add(k)),
        title: typeof g?.title === 'string' ? g.title.trim().slice(0, 140) : '',
        why: typeof g?.why === 'string' ? g.why.trim().slice(0, 300) : '',
      }))
      .filter((g) => g.keys.length && g.title)
  } catch {
    return []
  }
}

const signatureOf = (items) => items.map((i) => i.key).sort().join('|')

function readKept() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return Array.isArray(kept?.groups) ? kept : null
  } catch {
    return null
  }
}

function keep(signature, groups) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify({ at: new Date().toISOString(), signature, groups }), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

// One run at a time; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmPriorities ??= { running: null, error: '', last: 0 }

function order(items) {
  return new Promise((resolve) => {
    const env = { ...process.env, VOICE: 'off' }
    delete env.CLAUDECODE
    delete env.CLAUDE_CODE_ENTRYPOINT
    const job = spawn(CLAUDE_BIN, askOnceArgs('sophia', prioritiesPrompt(items)), { cwd: HUB_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    job.stdout.setEncoding('utf8').on('data', (d) => (out += d))
    job.stderr.setEncoding('utf8').on('data', (d) => console.error('[priorities]', String(d).trim()))
    const stop = setTimeout(() => job.kill(), 4 * 60_000) // a stuck run must not hold the order forever
    const done = (why) => {
      clearTimeout(stop)
      let groups = []
      try {
        groups = parsePriorities(JSON.parse(out).result ?? '', items.map((i) => i.key))
      } catch {}
      if (groups.length) keep(signatureOf(items), groups)
      g.__hgmPriorities.error = groups.length ? '' : why || 'Sophia could not order the list this time.'
      resolve()
    }
    job.on('error', (err) => done(`Sophia could not start: ${err.message}`))
    job.on('exit', (code) => done(code ? `Sophia stopped early (${code}).` : ''))
  })
}

/**
 * Sophia's kept order for these items, whether it is for exactly these (`current`), and whether she is ordering now.
 * A changed list starts a run in the background, at most every 5 minutes; a single line needs no order.
 */
export function priorities(items, now = Date.now()) {
  const kept = readKept()
  const current = kept?.signature === signatureOf(items)
  const state = g.__hgmPriorities
  if (!current && items.length > 1 && !state.running && now - state.last >= GAP_MS) {
    state.last = now
    state.error = ''
    state.running = order(items).finally(() => (state.running = null))
  }
  return { groups: kept?.groups ?? [], at: kept?.at ?? null, current, working: Boolean(state.running), error: state.error }
}
