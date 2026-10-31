import { makerOf } from './agents.mjs'
import { getChat, listChats } from './chats.mjs'

/**
 * How long a developer's code change usually takes (AnhTuan, 2026-10-30: he wants to know how long someone will work on
 * a job he gives them). Only from their own past jobs in the saved chats, never a guess: a job runs from his tap on Run
 * (proposal.ran) to the end of its last turn (proposal.done, lib/brain.mjs runFix). The fix card shows it before Run
 * (components/fix-card.tsx), and the job's line under its developer while it runs (lib/work.mjs agentJobs).
 */
const LAST = 20 // a developer's newest jobs that count
const ENOUGH = 3 // fewer jobs than this give no estimate

/** When the code change on turn i ended: its done stamp, or for a card from before it, the first reply after its Run. */
export function jobEnd(turns, i) {
  const p = turns[i].proposal
  return p.done || turns.find((t, j) => j > i && t.role === 'assistant' && t.at > p.ran)?.at || ''
}

/** Minutes from his Run to the job's end, or null while it has not ended. */
export function jobMinutes(turns, i) {
  const end = jobEnd(turns, i)
  return end ? (Date.parse(end) - Date.parse(turns[i].proposal.ran)) / 60_000 : null
}

/** A developer's newest jobs that ended, newest first, with their size ('' on a card from before sizes). */
// ponytail: reads every chat per call, like listChats; an index of job times once that is slow.
export function jobTimes(name, chats = listChats().map((c) => getChat(c.id))) {
  const jobs = []
  for (const chat of chats) {
    const turns = chat?.turns ?? []
    for (const [i, t] of turns.entries()) {
      const p = t.proposal
      if (p?.kind !== 'fix' || !p.ran || makerOf(p) !== name) continue
      const min = jobMinutes(turns, i)
      if (min > 0) jobs.push({ size: p.size ?? '', min, ran: p.ran })
    }
  }
  return jobs.sort((a, b) => b.ran.localeCompare(a.ran)).slice(0, LAST)
}

/** The q quantile of sorted numbers, between neighbours. */
function quantile(xs, q) {
  const at = (xs.length - 1) * q
  const lo = Math.floor(at)
  return xs[lo] + (xs[Math.ceil(at)] - xs[lo]) * (at - lo)
}

/**
 * The middle half of their times (25th to 75th percentile) in whole minutes, from the jobs of this size when there are
 * ENOUGH, else from all of them (`sized` false); null with fewer than ENOUGH of those.
 */
export function estimate(jobs, size = '') {
  const same = size ? jobs.filter((j) => j.size === size) : []
  const used = same.length >= ENOUGH ? same : jobs
  if (used.length < ENOUGH) return null
  const xs = used.map((j) => j.min).sort((a, b) => a - b)
  const low = Math.max(1, Math.round(quantile(xs, 0.25)))
  return { low, high: Math.max(low, Math.round(quantile(xs, 0.75))), n: used.length, sized: used === same }
}

/** The estimate for a code change card: its maker's jobs (lib/agents.mjs makerFor), of its size when they have enough. */
export const estimateFor = (name, size) => estimate(jobTimes(name), size)

/** How a turn the team takes on its own starts (lib/work.mjs startWork), so its time can be found again. */
export const WORK_ASK = 'On your own, from your to-do (nobody asked yet): '

/**
 * An agent's newest work turns that ended (lib/work.mjs), newest first: from its You line to the last reply before his
 * next line, for the progress bar while one runs (app/page.tsx, AnhTuan's Loom 2026-10-30).
 */
export function workTimes(agent, chats = listChats().map((c) => getChat(c.id))) {
  const jobs = []
  for (const chat of chats) {
    if (chat?.agent !== agent) continue
    const turns = chat.turns ?? []
    for (const [i, t] of turns.entries()) {
      if (t.role !== 'you' || !t.text.startsWith(WORK_ASK)) continue
      const next = turns.findIndex((x, j) => j > i && x.role === 'you')
      const end = turns[(next < 0 ? turns.length : next) - 1]
      const min = end?.role === 'assistant' ? (Date.parse(end.at) - Date.parse(t.at)) / 60_000 : 0
      if (min > 0) jobs.push({ size: '', min, ran: t.at })
    }
  }
  return jobs.sort((a, b) => b.ran.localeCompare(a.ran)).slice(0, LAST)
}
