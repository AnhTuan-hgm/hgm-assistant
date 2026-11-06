import { execFile, spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { agentOf, makerOf } from './agents.mjs'
import { doneSince, torontoDay } from './asana.mjs'
import { CLAUDE_BIN, HUB_ROOT, askOnceArgs, claudeEnv } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { doneLines } from './dismissed.mjs'
import { recentReports } from './reports.mjs'
import { TZ, dataPath } from './settings.mjs'
import { TIDY_ASK } from './worktrees.mjs'

/**
 * His work summary under My to-do (AnhTuan's Loom, 2026-10-28: "under my to-do ... a type of summary ... what we have
 * done today ... a table display ... the owner is Sophia ... so I can update my schedule and let the team know what I
 * have done yesterday and today"). A one-shot Sophia turns yesterday's and today's work into rows: the team's reports
 * (lib/reports.mjs), the code changes he ran and the Chat messages he sent (from the chats' cards), the lines he ticked
 * done (lib/dismissed.mjs) and his Asana tasks completed. Made when he opens it; nothing is sent.
 */
const file = () => process.env.SUMMARY_FILE ?? dataPath('summary.json')
// ponytail: made again at most every 5 minutes while he looks, and only when what happened changed
const GAP_MS = 5 * 60_000
const DAY_MS = 24 * 3600_000
const MAX_LINES = 200
const NOISE = new Set(['Her check of client and team Chat', 'Her ideas for the portal', TIDY_ASK]) // lists, not work done
const clock = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' })
const flat = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n)

/**
 * What happened yesterday and today (Toronto), one line each, oldest first. `tasks`: his Asana tasks done (doneSince).
 * `days`: other Toronto days instead, as YYYY-MM-DD (his daily update's week, lib/daily.mjs).
 */
export function summaryLines(now = Date.now(), tasks = [], days = null) {
  const today = torontoDay(new Date(now).toISOString())
  const yesterday = torontoDay(new Date(now - DAY_MS).toISOString())
  const within = new Set(days ?? [today, yesterday])
  const oldest = [...within].sort()[0]
  const inside = (iso) => Boolean(iso) && within.has(torontoDay(iso))
  const lines = []
  const add = (iso, text) => inside(iso) && lines.push([iso, `${clock.format(new Date(iso))} | ${text}`])
  for (const r of recentReports(500)) {
    if (!NOISE.has(r.asked)) add(r.at, `${agentOf(r.agent)?.name ?? r.agent} reported${r.asked ? ` on "${flat(r.asked, 160)}"` : ''}: ${flat(r.said, 400)}`)
  }
  for (const item of listChats()) {
    if (torontoDay(item.updatedAt) < oldest) break // newest first
    for (const t of getChat(item.id)?.turns ?? []) {
      const p = t.proposal
      if (p?.ran) add(p.ran, `AnhTuan ran a code change in ${p.repo} (${makerOf(p)} makes it): ${flat(p.ask, 300)}`)
      if (p?.sent?.createTime) add(p.sent.createTime, `AnhTuan sent a Google Chat message: ${flat(p.sent.text, 240)}`)
    }
  }
  for (const d of doneLines()) if (!d.key.startsWith('summary:')) add(d.at, `AnhTuan ticked done on his to-do: ${flat(d.text, 240)}`)
  for (const t of tasks) add(t.at, `AnhTuan completed the Asana task "${flat(t.name, 160)}"${t.projects?.length ? ` (${t.projects.join(', ')})` : ''}`)
  lines.sort((a, b) => a[0].localeCompare(b[0]))
  return { today, yesterday, lines: lines.slice(-MAX_LINES).map(([, text]) => text) }
}

// A PR named in what happened, with its state on GitHub now: a row is not "waiting to merge" for a PR he merged since
// (AnhTuan's Loom, 2026-10-28: the summary said Leo's PR #80 waited on his merge; GitHub showed it merged).
const PR = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/g
const ghState = (url) =>
  new Promise((resolve, reject) =>
    execFile('gh', ['pr', 'view', url, '--json', 'state,mergedAt', '-q', '.state + " " + (.mergedAt // "")'], { timeout: 20_000 }, (err, out) =>
      err ? reject(err) : resolve(out.trim()),
    ),
  )

/** "<url> is MERGED <when>" for each PR in `lines` (at most 30), from GitHub now; one it cannot read is left out. */
export async function prStates(lines, view = ghState) {
  const urls = [...new Set(lines.flatMap((l) => l.match(PR) ?? []))].slice(0, 30)
  const states = await Promise.all(urls.map((url) => view(url).then((st) => `${url} is ${st}`, () => '')))
  return states.filter(Boolean)
}

export function summaryPrompt({ today, yesterday, lines, prs = [] }) {
  return [
    `Make AnhTuan's work summary for yesterday (${yesterday}) and today (${today}) from what happened below (Toronto times).`,
    'Answer from these lines alone; do not look anything up, and send nothing.',
    'One row per piece of work: merge lines that are the same job (a code change, its report and the message about it are one row).',
    'Leave out checks that found nothing new, refreshes, and questions that went nowhere.',
    'who: AnhTuan, Sophia, Leo, Lucas, Emma or Olivia, whoever did the work (AnhTuan for what he did, sent or ticked himself).',
    'what: what was done, one short sentence a teammate would understand, naming the client or project.',
    'status: "done", or "waiting: <on whom or what>", or "blocked: <why>", in a few words.',
    'link: a PR or page https URL from the lines for that row, else "".',
    'What happened, oldest first:',
    ...lines,
    ...(prs.length
      ? ['Pull requests as they are now on GitHub (checked just now; this wins over what the lines said): a MERGED one is done, a CLOSED one is not waiting on anyone.', ...prs]
      : []),
    'Answer with only JSON, the most important first in each day, at most 12 rows a day:',
    '{"today": [{"who": "", "what": "", "status": "", "link": ""}], "yesterday": []}',
  ].join('\n')
}

/** The rows in Sophia's answer, cleaned; null when it is not the JSON asked for. */
export function parseSummary(text) {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end < start) return null
  const rows = (list) =>
    (Array.isArray(list) ? list : [])
      .map((r) => ({
        who: flat(r?.who, 40),
        what: flat(r?.what, 300),
        status: flat(r?.status, 140) || 'done',
        link: /^https:\/\/\S+$/.test(r?.link ?? '') ? r.link.slice(0, 400) : '',
      }))
      .filter((r) => r.who && r.what)
      .slice(0, 12)
  try {
    const o = JSON.parse(text.slice(start, end + 1))
    return o && typeof o === 'object' ? { today: rows(o.today), yesterday: rows(o.yesterday) } : null
  } catch {
    return null
  }
}

function readKept() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return Array.isArray(kept?.today) ? kept : null
  } catch {
    return null
  }
}

function keep(kept) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(kept), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

// One run at a time; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmSummary ??= { running: null, error: '' }

function ask(prompt) {
  return new Promise((resolve) => {
    const job = spawn(CLAUDE_BIN, askOnceArgs('sophia', prompt), { cwd: HUB_ROOT, env: claudeEnv(), stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    job.stdout.setEncoding('utf8').on('data', (d) => (out += d))
    job.stderr.setEncoding('utf8').on('data', (d) => console.error('[summary]', String(d).trim()))
    const stop = setTimeout(() => job.kill(), 4 * 60_000) // a stuck run must not hold the summary forever
    const done = (why) => {
      clearTimeout(stop)
      let result = ''
      try {
        result = JSON.parse(out).result ?? ''
      } catch {}
      resolve({ rows: parseSummary(result), why })
    }
    job.on('error', (err) => done(`Sophia could not start: ${err.message}`))
    job.on('exit', (code) => done(code ? `Sophia stopped early (${code}).` : ''))
  })
}

async function make(now) {
  let tasks = []
  let note = ''
  try {
    tasks = await doneSince(new Date(now - 2 * DAY_MS).toISOString())
  } catch (err) {
    note = `Asana: ${err.message}`
  }
  const input = { ...summaryLines(now, tasks), prs: [] }
  input.prs = await prStates(input.lines)
  const signature = crypto.createHash('sha1').update([...input.lines, ...input.prs].join('\n')).digest('hex')
  const kept = readKept()
  const at = new Date(now).toISOString()
  if (kept?.signature === signature && kept.days === `${input.yesterday}|${input.today}`) return keep({ ...kept, at })
  const base = { at, signature, days: `${input.yesterday}|${input.today}`, note }
  if (!input.lines.length) return keep({ ...base, today: [], yesterday: [] })
  const { rows, why } = await ask(summaryPrompt(input))
  if (rows) keep({ ...base, ...rows })
  else g.__hgmSummary.error = why || 'Sophia could not make the summary this time.'
}

/**
 * A row's key for his Done tick (AnhTuan's Loom "Request to Review Summary Table Updates", 2026-11-05): who and its link,
 * else what, so the tick holds when Sophia makes the table again. A row she rewords without a link comes back unticked.
 */
export const summaryKey = (r) => `summary:${r.who}:${r.link || r.what}`.slice(0, 400)

/** The rows with their key, "done" when he ticked that key (lib/dismissed.mjs). */
export function withTicks(rows = [], ticked = new Set(doneLines().map((d) => d.key))) {
  return rows.map((r) => {
    const key = summaryKey(r)
    return { ...r, key, ...(ticked.has(key) && { status: 'done' }) }
  })
}

/**
 * The kept summary, and whether Sophia is making one now. One older than 5 minutes, from another day, or asked for again
 * (`force`, his Refresh) is made again in the background; the page asks until `working` is false.
 */
export function daySummary({ force = false, now = Date.now() } = {}) {
  const state = g.__hgmSummary
  const kept = readKept()
  const stale = !kept || now - Date.parse(kept.at) >= GAP_MS || !kept.days?.endsWith(torontoDay(new Date(now).toISOString()))
  if (!state.running && (force || stale)) {
    state.error = ''
    state.running = make(now).finally(() => (state.running = null))
  }
  const ticked = new Set(doneLines().map((d) => d.key))
  return {
    today: withTicks(kept?.today, ticked),
    yesterday: withTicks(kept?.yesterday, ticked),
    at: kept?.at ?? null,
    note: kept?.note ?? '',
    working: Boolean(state.running),
    error: state.error,
  }
}
