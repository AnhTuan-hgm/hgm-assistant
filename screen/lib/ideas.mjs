import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { AI_SITES_DIR, CLAUDE_BIN, HUB_ROOT, askOnceArgs } from './brain.mjs'
import { orderOf, setOrder } from './order.mjs'
import { report } from './reports.mjs'

/**
 * Olivia's to-do on the AI page: ideas to improve the client portal (AnhTuan, 2026-10-27: "Olivia should give me an idea
 * of any innovation for this portal, just like what needs to be improved"). A one-shot Olivia writes them; the list is
 * kept a day in one small file, so picking her does not cost a brain turn each time, and New ideas writes it again.
 * His Approve or Not now on an idea (AnhTuan's Loom, 2026-10-29, "Approving Feature Updates with Sophia") is kept by
 * title in a file of its own, since her list is written again every day.
 */
const file = () => process.env.IDEAS_FILE ?? path.join(os.homedir(), '.hgm-screen', 'ideas.json')
const verdictsFile = () => process.env.IDEA_VERDICTS_FILE ?? path.join(os.homedir(), '.hgm-screen', 'idea-verdicts.json')
const KEEP_MS = 24 * 3600_000
const LATER_MS = 30 * 24 * 3600_000 // Not now hides an idea for 30 days
// ponytail: an approved idea stays on Leo's to-do 14 days, as long as lib/dismissed.mjs remembers a line he put away, so
// one he put away never comes back; dropping it when its PR merges would be exact.
const APPROVED_MS = 14 * 24 * 3600_000
/** Portal ideas are hgm-doc, Leo's (lib/agents.mjs LEO_REPOS). */
export const IDEAS_DEV = 'leo'
/** An idea's line wherever it shows (her list, Leo's, lib/dismissed.mjs, lib/order.mjs). */
export const ideaKey = (title) => `idea:${title}`
/** What an approved idea asks Leo, from his to-do and in his work slot (lib/work.mjs). */
export const ideaAsk = (i) =>
  `AnhTuan approved Olivia's idea for the client portal (hgm-doc): "${i.title}". ${i.why} Read the portal code it touches and come back with a fix card for it, or with your questions for him if it is not clear enough to build.`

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

/** His verdicts by title: `{ verdict: 'approve' | 'later', at, why, taken }`. */
function readVerdicts() {
  try {
    const kept = JSON.parse(fs.readFileSync(verdictsFile(), 'utf8'))
    return kept && typeof kept === 'object' ? kept : {}
  } catch {
    return {}
  }
}

function saveVerdicts(all) {
  fs.mkdirSync(path.dirname(verdictsFile()), { recursive: true, mode: 0o700 })
  const tmp = `${verdictsFile()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, verdictsFile())
}

/**
 * His Approve or Not now on an idea on her list now. Approve puts it at the top of Leo's to-do (lib/order.mjs), where his
 * next work slot takes it (lib/work.mjs), and tells Sophia in one line; Not now hides it for 30 days.
 */
export function decide(title, verdict, now = Date.now()) {
  if (verdict !== 'approve' && verdict !== 'later') throw new Error('verdict: approve or later')
  const idea = readKept()?.ideas.find((i) => i.title === title)
  if (!idea) throw new Error('That idea is no longer on her list.')
  const all = Object.fromEntries(Object.entries(readVerdicts()).filter(([, v]) => now - Date.parse(v.at) < LATER_MS))
  if (verdict === 'approve' && all[title]?.verdict === 'approve') return // a second tap
  all[title] = { verdict, at: new Date(now).toISOString(), why: idea.why }
  saveVerdicts(all)
  if (verdict !== 'approve') return
  const key = ideaKey(title)
  setOrder(IDEAS_DEV, [key, ...orderOf(IDEAS_DEV).filter((k) => k !== key)].slice(0, 300))
  report({ agent: 'olivia', asked: title, said: `AnhTuan approved Olivia's portal idea "${title}". It is at the top of Leo's to-do; his next work slot reads the code and comes back with a fix card or a question.` })
}

/** The ideas he approved in the last 14 days, newest first, for Leo's to-do and his work slot. */
export const approvedIdeas = (now = Date.now()) =>
  Object.entries(readVerdicts())
    .filter(([, v]) => v.verdict === 'approve' && now - Date.parse(v.at) < APPROVED_MS)
    .map(([title, v]) => ({ title, why: v.why ?? '', at: v.at, taken: v.taken ?? '' }))
    .sort((a, b) => b.at.localeCompare(a.at))

/** Leo's work slot took an approved idea: it is worked once, and its line then follows that work. */
export function takeIdea(title, now = Date.now()) {
  const all = readVerdicts()
  if (all[title]?.verdict !== 'approve') return
  all[title].taken = new Date(now).toISOString()
  saveVerdicts(all)
}

// One run at a time, shared by every page that asks meanwhile; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmIdeas ??= { running: null, error: '' }

function write() {
  return new Promise((resolve) => {
    const env = { ...process.env, VOICE: 'off' }
    delete env.CLAUDECODE
    delete env.CLAUDE_CODE_ENTRYPOINT
    // what he decided in the last 30 days, so a reworded one does not slip past Not now
    const decided = Object.keys(readVerdicts()).map((t) => `"${t}"`)
    const prompt = decided.length ? `${IDEAS_PROMPT} He already approved or put off these, so do not give them again: ${decided.join(', ')}.` : IDEAS_PROMPT
    const job = spawn(CLAUDE_BIN, askOnceArgs('olivia', prompt), { cwd: HUB_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] })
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
 * background; the page asks again until it is done (a long request would hit the tunnel's 100 s limit). One he put off
 * is left out for 30 days, one he approved carries `approved`, when.
 */
export function ideas({ fresh = false, now = Date.now() } = {}) {
  const kept = readKept()
  const old = !kept || now - Date.parse(kept.at) > KEEP_MS
  const state = g.__hgmIdeas
  if ((fresh || old) && !state.running) {
    state.error = ''
    state.running = write().finally(() => (state.running = null))
  }
  const decided = readVerdicts()
  const list = (kept?.ideas ?? [])
    .filter((i) => !(decided[i.title]?.verdict === 'later' && now - Date.parse(decided[i.title].at) < LATER_MS))
    .map((i) => (decided[i.title]?.verdict === 'approve' ? { ...i, approved: decided[i.title].at } : i))
  return { ideas: list, at: kept?.at ?? null, writing: Boolean(state.running), error: state.error }
}
