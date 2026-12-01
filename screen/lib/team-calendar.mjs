import { DEVELOPERS, taskOwner } from './agents.mjs'
import { TZ } from './settings.mjs'

/**
 * The AI team's calendar (AnhTuan's Loom "Agent features, calendar and designer overview", 2026-11-09: "the calendar,
 * a calendar for the team"): on each day of a week, what is due on whose to-do (his Asana tasks, each with the agent whose
 * list has it, lib/agents.mjs taskOwner, else Sophia's, who keeps his tasks) and what each agent finished (their reports
 * to Sophia that say Done, lib/reports.mjs), and what he scheduled for each at a time (lib/queue.mjs). Days are Toronto's.
 */

/** A time's day in Toronto, YYYY-MM-DD. */
export const dayOf = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ })

/** The week (Sunday first) a YYYY-MM-DD day falls in, as its seven days. */
export function weekOf(day) {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - d.getUTCDay())
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(d)
    x.setUTCDate(d.getUTCDate() + i)
    return x.toISOString().slice(0, 10)
  })
}

/** The day `n` days from a YYYY-MM-DD day. */
export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const clock = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })

/**
 * An agent's chats by time (AnhTuan in Olivia's chat, 2026-12-01: "Review and arrange conversation history by time"):
 * newest first by their last activity (updatedAt), under the Toronto day each falls on, headed Today, Yesterday, the
 * weekday for the rest of this week (Sunday first, as weekOf), then the date, with its year once that is not this one.
 * Each chat carries its time, "4:13 PM".
 * @template {{ updatedAt: string }} T
 * @param {T[]} chats
 * @param {number} [now]
 * @returns {{ day: string, label: string, chats: (T & { time: string })[] }[]}
 */
export function chatDays(chats, now = Date.now()) {
  const today = dayOf(new Date(now).toISOString())
  const label = (day) => {
    if (day === today) return 'Today'
    if (day === addDays(today, -1)) return 'Yesterday'
    const date = weekOf(today).includes(day) ? { weekday: 'long' } : { month: 'short', day: 'numeric', ...(day.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) }
    return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...date })
  }
  const days = []
  for (const chat of [...chats].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))) {
    const day = dayOf(chat.updatedAt)
    if (days.at(-1)?.day !== day) days.push({ day, label: label(day), chats: [] })
    days.at(-1).chats.push({ ...chat, time: clock.format(new Date(chat.updatedAt)) })
  }
  return days
}

/**
 * The one line a report shows (AnhTuan's Loom, 2026-10-30: the reports give him too much): its first line without marks or
 * the name label, with the line after a bare "Done" (lib/agents.mjs TEAM: Done, what changed, the link).
 */
export function oneLine(text = '') {
  const lines = text
    .replace(/^\s*\*\*[^*\n]+:\*\*/, '')
    .split('\n')
    .map((l) => l.replace(/[*=#`]/g, '').trim())
    .filter(Boolean)
  return /^(not )?done[.!]?$/i.test(lines[0] ?? '') ? lines.slice(0, 2).join(' · ') : (lines[0] ?? '')
}

/**
 * A report of a finished job (lib/agents.mjs JOB_REPLY: Done, what changed, the link), not an ordinary turn: his Loom of
 * 2026-11-09 asked what Lucas's "Done this week 109" was, every research turn and Chat check counted as done.
 */
export const finished = (r) => /^done\b/i.test(oneLine(r.said))

/** What a finished job did, without its "Done ·" or links (its PR is prOf's). */
export const whatDone = (r) =>
  oneLine(r.said)
    .replace(/^done[.!]?( · )?/i, '')
    .replace(/\s*https?:\/\/\S+/g, '')
    .trim()

/** The first PR a report links to, or ''. */
export const prOf = (text = '') => /https:\/\/github\.com\/[^\s)\]]+\/pull\/\d+/.exec(text)?.[0] ?? ''

/** Whose list an Asana task of his is on: a developer's by taskOwner, else Sophia's. */
export const ownerOf = (task) => {
  const id = taskOwner(task)
  return id && DEVELOPERS.includes(id) ? id : 'sophia'
}

/**
 * The calendar's items from his open tasks (app/api/asana/tasks `groups`) and the team's reports: `days`, each day's
 * items (due ones first), and `undated`, the tasks with no due date. `today` decides which due ones are late.
 */
export function calendarItems(groups, reports, today, queues = {}) {
  const days = {}
  const put = (day, item) => (days[day] ??= []).push(item)
  const tasks = ['overdue', 'today', 'upcoming'].flatMap((g) => groups?.[g] ?? [])
  for (const t of tasks) {
    const day = t.due.length === 10 ? t.due : dayOf(t.due)
    put(day, { key: `asana:${t.gid}`, kind: 'due', agent: ownerOf(t), title: t.name, url: t.url, late: day < today })
  }
  for (const r of (reports ?? []).filter(finished)) {
    put(dayOf(r.at), { key: `report:${r.id}`, kind: 'done', agent: r.agent, title: whatDone(r) || r.asked || 'Finished a job', chat: r.chat, at: r.at })
  }
  // what he scheduled for an agent at a time (lib/queue.mjs `when`), on its day, until it runs
  for (const [agent, items] of Object.entries(queues ?? {}))
    for (const x of Array.isArray(items) ? items : []) if (x.when && !x.sent) put(dayOf(x.when), { key: `queue:${x.id}`, kind: 'scheduled', agent, title: x.text, at: x.when })
  const RANK = { due: 0, scheduled: 1, done: 2 }
  for (const list of Object.values(days)) list.sort((a, b) => RANK[a.kind] - RANK[b.kind] || (a.at ?? '').localeCompare(b.at ?? ''))
  const undated = (groups?.none ?? []).map((t) => ({ key: `asana:${t.gid}`, kind: 'due', agent: ownerOf(t), title: t.name, url: t.url }))
  return { days, undated }
}
