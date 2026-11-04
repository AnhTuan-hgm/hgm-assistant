import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { AI_SITES_DIR, CLAUDE_BIN, HUB_ROOT, askOnceArgs, claudeEnv } from './brain.mjs'
import { report } from './reports.mjs'

/**
 * Olivia's to-do on the AI page: ideas to improve the client portal (AnhTuan, 2026-10-27: "Olivia should give me an idea
 * of any innovation for this portal, just like what needs to be improved"). A one-shot Olivia writes them; the list is
 * kept a day in one small file, so picking her does not cost a brain turn each time, and New ideas writes it again.
 */
const file = () => process.env.IDEAS_FILE ?? path.join(os.homedir(), '.hgm-screen', 'ideas.json')
const KEEP_MS = 24 * 3600_000

export const IDEAS_PROMPT = [
  'Look at the client portal (hgmportal.com): its code in the hgm-doc checkout',
  `(${path.join(AI_SITES_DIR, 'hgm portal - LIVE')}), the requests clients sent through it in the last weeks`,
  '(Asana project 1211787699775340) and what is open in his Asana.',
  'Give five ideas to improve the portal or something new it could do, the most valuable first:',
  'where clients get stuck, what they keep asking for, what the team does by hand that the portal could do.',
  'Answer with only a JSON array and nothing else: [{"title": "the idea in a few words", "why": "one sentence: the problem it solves and for whom"}]',
].join(' ')

/** The ideas in Olivia's answer: the first JSON array in it, cleaned; [] when there is none. */
export function parseIdeas(text) {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end < start) return []
  try {
    const list = JSON.parse(text.slice(start, end + 1))
    if (!Array.isArray(list)) return []
    return list
      .filter((i) => i && typeof i.title === 'string' && i.title.trim())
      .slice(0, 8)
      .map((i) => ({ title: i.title.trim().slice(0, 140), why: typeof i.why === 'string' ? i.why.trim().slice(0, 500) : '' }))
  } catch {
    return []
  }
}

function readKept() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return Array.isArray(kept?.ideas) ? kept : null
  } catch {
    return null
  }
}

/** Temp file then rename, like groups.mjs. */
function keep(ideas) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify({ at: new Date().toISOString(), ideas }), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

// One run at a time, shared by every page that asks meanwhile; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmIdeas ??= { running: null, error: '' }

function write() {
  return new Promise((resolve) => {
    const job = spawn(CLAUDE_BIN, askOnceArgs('olivia', IDEAS_PROMPT), { cwd: HUB_ROOT, env: claudeEnv(), stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    job.stdout.setEncoding('utf8').on('data', (d) => (out += d))
    job.stderr.setEncoding('utf8').on('data', (d) => console.error('[ideas]', String(d).trim()))
    const stop = setTimeout(() => job.kill(), 6 * 60_000) // a stuck run must not hold the list forever
    const done = (why) => {
      clearTimeout(stop)
      let ideas = []
      try {
        ideas = parseIdeas(JSON.parse(out).result ?? '')
      } catch {}
      if (ideas.length) {
        keep(ideas)
        report({ agent: 'olivia', asked: 'Her ideas for the portal', said: ideas.map((i) => `${i.title}: ${i.why}`).join(' | ') })
      }
      g.__hgmIdeas.error = ideas.length ? '' : why || 'Olivia gave no ideas this time. Try New ideas.'
      resolve()
    }
    job.on('error', (err) => done(`Olivia could not start: ${err.message}`))
    job.on('exit', (code) => done(code ? `Olivia stopped early (${code}).` : ''))
  })
}

/**
 * The kept ideas, and whether Olivia is writing new ones. A list older than a day, or `fresh`, starts a run in the
 * background; the page asks again until it is done (a long request would hit the tunnel's 100 s limit).
 */
export function ideas({ fresh = false } = {}) {
  const kept = readKept()
  const old = !kept || Date.now() - Date.parse(kept.at) > KEEP_MS
  const state = g.__hgmIdeas
  if ((fresh || old) && !state.running) {
    state.error = ''
    state.since = new Date().toISOString() // when this run started, for the Working now line (agent-status.mjs)
    state.running = write().finally(() => (state.running = null))
  }
  return { ideas: kept?.ideas ?? [], at: kept?.at ?? null, writing: Boolean(state.running), error: state.error }
}
