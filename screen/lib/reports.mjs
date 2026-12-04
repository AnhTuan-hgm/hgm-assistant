import fs from 'node:fs'
import path from 'node:path'
import { agentOf } from './agents.mjs'
import { TZ, dataPath } from './settings.mjs'

/**
 * The AI team reports to Sophia (AnhTuan, 2026-10-27: "anyone in AI team, after finishing the job, will need to report to
 * Sophia"). A teammate's finished turn in their own chat (a fix job's too), Emma's Chat check when her list changes and
 * Olivia's new ideas each leave a report here. Sophia gets the ones she has not had with her next turn (brain.mjs ask):
 * his next message to her, or a run of the daily loop in her Daily chat (lib/loop.mjs), whichever comes first. The AI
 * page lists the latest under her. Handoff answers in her own chat reach her already.
 */
const file = () => process.env.REPORTS_FILE ?? dataPath('reports.json')
// enough for yesterday and today in his work summary (lib/summary.mjs); 50 held about an hour of a busy afternoon
const KEEP = 500
const SAID = 1500

function readAll() {
  try {
    const list = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

/** Temp file then rename, like groups.mjs. */
function save(list) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(list), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

/**
 * A teammate finished a job: `asked` is what started it, `said` what came of it, up to `limit` characters, `replies` the
 * short answers it asks him for (lib/proposal.mjs REPLIES_MARK), buttons on Sophia's Hear from card. Newest first, the
 * last 500 kept.
 */
export function report({ agent, asked = '', said = '', chat = '', limit = SAID, replies = [] }) {
  if (!said.trim()) return
  const entry = { id: crypto.randomUUID(), at: new Date().toISOString(), agent, chat, asked: asked.trim().slice(0, 300), said: said.trim().slice(0, limit), ...(replies.length && { replies }), read: false }
  save([entry, ...readAll()].slice(0, KEEP))
}

/** The reports Sophia has not had yet, oldest first; they are hers now. */
export function takeReports() {
  const list = readAll()
  const fresh = list.filter((r) => !r.read)
  if (fresh.length) save(list.map((r) => ({ ...r, read: true })))
  return fresh.reverse()
}

/** The latest reports, newest first, for the AI page. */
export const recentReports = (n = 10) => readAll().slice(0, n)

/** Every kept report from `since` (an ISO time) on, newest first: what the team finished, for its calendar and pages. */
export const reportsSince = (since) => readAll().filter((r) => r.at >= since)

const toronto = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' })

/** One report as Sophia reads it. */
export const reportLine = (r) =>
  `${agentOf(r.agent)?.name ?? r.agent} (${toronto.format(new Date(r.at))})${r.asked ? `, on "${r.asked}"` : ''}: ${r.said}`
