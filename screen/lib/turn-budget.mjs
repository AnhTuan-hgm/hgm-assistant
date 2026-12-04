import fs from 'node:fs'
import path from 'node:path'
import { TZ, dataPath } from './settings.mjs'

/**
 * Daily turn budget per agent (AnhTuan's ask, 2026-11-04): each agent's unasked turns count per Toronto day, default cap 20.
 * Unasked means Work turns, queue items, the Design sync and Olivia's daily review. The daily loop's runs are not counted
 * (lib/loop.mjs): its Daily chat is Sophia's from 2026-12-04, and its 17 runs a weekday would leave her 3. Emma's own Chat checks
 * (lib/emma.mjs) are not counted, so her watch lasts the whole day (Olivia's daily review, 2026-11-23: 17 checks from
 * 9:27 AM to 1:57 PM, then none while Denver's 3:24 PM Tàberg Falls message waited); her work turns still are.
 * At the cap those wait until tomorrow, or until he raises the cap for today (setCap, app/api/turn-budget). His own turns
 * in his chats are never capped or counted (lib/brain.mjs ask). Kept in ~/.hgm-screen/turn-budget.json: the day, each
 * agent's count and any raised cap; a new Toronto day starts every count and cap again.
 */
export const DEFAULT_CAP = 20
const file = () => process.env.TURN_BUDGET_FILE ?? dataPath('turn-budget.json')

/** The Toronto calendar day of `now`, as YYYY-MM-DD. */
export function torontoDay(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now))
}

/** Today's counts and caps; an earlier day's are dropped. */
function load(now) {
  const day = torontoDay(now)
  let saved = {}
  try {
    saved = JSON.parse(fs.readFileSync(file(), 'utf8'))
  } catch {}
  return saved.day === day ? { day, counts: saved.counts ?? {}, caps: saved.caps ?? {} } : { day, counts: {}, caps: {} }
}

/** Temp file then rename, like pause.mjs. */
function keep(state) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(state), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

/** One agent's turns today: `used`, the `cap`, what is `left`, and whether the cap is `reached`. */
export function budgetOf(agent, now = Date.now()) {
  const s = load(now)
  const used = s.counts[agent] ?? 0
  const cap = s.caps[agent] ?? DEFAULT_CAP
  return { used, cap, left: Math.max(0, cap - used), reached: used >= cap }
}

/** Counts one turn for `agent` when it is under its cap. False: the cap is reached and the turn waits. No agent, no count. */
export function spendTurn(agent, now = Date.now()) {
  if (!agent) return true
  const s = load(now)
  const used = s.counts[agent] ?? 0
  if (used >= (s.caps[agent] ?? DEFAULT_CAP)) return false
  s.counts[agent] = used + 1
  keep(s)
  return true
}

/** Raise (or lower) one agent's cap for today. */
export function setCap(agent, cap, now = Date.now()) {
  if (!Number.isInteger(cap) || cap < 1) throw new Error('cap must be a whole number, 1 or more')
  const s = load(now)
  s.caps[agent] = cap
  keep(s)
  return budgetOf(agent, now)
}
