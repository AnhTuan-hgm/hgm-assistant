import fs from 'node:fs'
import path from 'node:path'
import { TZ } from './settings.mjs'
import { noRepoOf } from './sites.mjs'

/**
 * AnhTuan's Asana tasks for the screen's Asana view (app/asana, 2026-10-16): Asana refuses to be framed, so the screen
 * reads his tasks with a personal access token instead. Changes happen only when he taps them in that view: done or not,
due date, comment, subtask done, new task (2026-10-16, "so I don't need to go back to Asana"); never a delete. The token is ASANA_TOKEN (or ASANA_PAT,
 * ASANA_ACCESS_TOKEN, ASANA_API_KEY): from the environment, else from .env.local in the hub or in screen/, read per
 * call so a newly saved token works without a restart. It is never logged or sent anywhere but Asana.
 */
const API = 'https://app.asana.com/api/1.0'
const NAMES = /^ASANA_(TOKEN|PAT|ACCESS_TOKEN|API_KEY|API_TOKEN|PERSONAL_ACCESS_TOKEN)$/
const hub = () => process.env.HUB_ROOT ?? path.resolve(process.cwd(), '..')

export function asanaToken() {
  for (const [k, v] of Object.entries(process.env)) if (NAMES.test(k) && v) return v.trim()
  for (const file of [path.join(hub(), '.env.local'), path.join(process.cwd(), '.env.local')]) {
    let text = ''
    try {
      text = fs.readFileSync(file, 'utf8')
    } catch {
      continue
    }
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
      const value = m?.[2].trim().replace(/^(['"])(.*)\1$/, '$2')
      if (m && NAMES.test(m[1]) && value) return value
    }
  }
  return null
}

async function asana(p, method = 'GET', data) {
  const token = asanaToken()
  if (!token) throw new Error('No Asana token yet: save ASANA_TOKEN=… in .env.local')
  const r = await fetch(API + p, {
    method,
    headers: { authorization: `Bearer ${token}`, accept: 'application/json', ...(data && { 'content-type': 'application/json' }) },
    ...(data && { body: JSON.stringify({ data }) }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok)
    throw new Error(
      r.status === 401
        ? 'Asana did not accept the token (401). Check ASANA_TOKEN in .env.local.'
        : `Asana ${r.status}: ${j.errors?.[0]?.message ?? 'request failed'}`,
    )
  return j
}

/** "YYYY-MM-DD" in Toronto for a date-time, or the date as given. */
export const torontoDay = (iso) => (iso.length === 10 ? iso : new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso)))

/** Tasks into Overdue, Today, Upcoming (soonest first) and No date, by their due day in Toronto against `today`. */
export function groupTasks(tasks, today) {
  const groups = { overdue: [], today: [], upcoming: [], none: [] }
  for (const t of tasks) {
    if (!t.due) groups.none.push(t)
    else {
      const day = torontoDay(t.due)
      groups[day < today ? 'overdue' : day === today ? 'today' : 'upcoming'].push(t)
    }
  }
  const byDue = (a, b) => a.due.localeCompare(b.due)
  groups.overdue.sort(byDue)
  groups.today.sort(byDue)
  groups.upcoming.sort(byDue)
  return groups
}

/**
 * His open tasks in every workspace, with what the list shows: name, due, projects, link. Also his Priority field ("#1"
 * to "#9", "High"; null when unset), which the daily loop plans by (lib/loop.mjs planOrder), and `noRepo`, the client
 * with no repo the task is for (lib/sites.mjs noRepoOf; null for any other), which keeps it off Lucas's list.
 */
export async function myTasks() {
  const me = (await asana('/users/me?opt_fields=name,workspaces.name')).data
  const tasks = []
  for (const w of me.workspaces ?? []) {
    let offset = ''
    do {
      const q = `assignee=me&workspace=${w.gid}&completed_since=now&limit=100&opt_fields=name,due_on,due_at,created_at,notes,projects.name,permalink_url,custom_fields.name,custom_fields.display_value${offset ? `&offset=${encodeURIComponent(offset)}` : ''}`
      const j = await asana(`/tasks?${q}`)
      for (const t of j.data ?? []) {
        tasks.push({
          gid: t.gid,
          name: t.name || 'Untitled task',
          due: t.due_at ?? t.due_on ?? null,
          timed: Boolean(t.due_at),
          priority: (t.custom_fields ?? []).find((f) => /^\s*priority\s*$/i.test(f.name ?? ''))?.display_value || null,
          created: t.created_at ?? null,
          notes: t.notes ?? '',
          projects: (t.projects ?? []).map((p) => p.name),
          noRepo: noRepoOf(t.name, (t.projects ?? []).map((p) => p.gid)), // Asana sends each project's gid with its name
          url: t.permalink_url,
          workspace: w.name,
        })
      }
      offset = j.next_page?.offset ?? ''
    } while (offset && tasks.length < 2000)
  }
  return tasks
}

/** His tasks completed since `since` (ISO) in every workspace, with when, for his work summary (lib/summary.mjs). */
export async function doneSince(since) {
  const me = (await asana('/users/me?opt_fields=name,workspaces.name')).data
  const done = []
  for (const w of me.workspaces ?? []) {
    let offset = ''
    let seen = 0
    do {
      const q = `assignee=me&workspace=${w.gid}&completed_since=${encodeURIComponent(since)}&limit=100&opt_fields=name,completed,completed_at,projects.name,permalink_url${offset ? `&offset=${encodeURIComponent(offset)}` : ''}`
      const j = await asana(`/tasks?${q}`)
      seen += (j.data ?? []).length
      for (const t of j.data ?? []) {
        if (t.completed && t.completed_at >= since) done.push({ name: t.name || 'Untitled task', at: t.completed_at, projects: (t.projects ?? []).map((p) => p.name), url: t.permalink_url })
      }
      offset = j.next_page?.offset ?? ''
    } while (offset && seen < 2000)
  }
  return done
}

/** One task in full: notes, who, where, and its comments, oldest first. */
export async function taskDetail(gid) {
  if (typeof gid !== 'string' || !/^\d{1,30}$/.test(gid)) throw new Error(`not an Asana task id: ${gid}`)
  const [t, s, sub] = await Promise.all([
    asana(`/tasks/${gid}?opt_fields=name,notes,due_on,due_at,completed,assignee.name,projects.name,permalink_url,created_at,modified_at`),
    asana(`/tasks/${gid}/stories?opt_fields=type,resource_subtype,text,created_by.name,created_at&limit=100`),
    asana(`/tasks/${gid}/subtasks?opt_fields=name,completed,due_on&limit=100`),
  ])
  const d = t.data
  return {
    gid,
    name: d.name || 'Untitled task',
    notes: d.notes ?? '',
    due: d.due_at ?? d.due_on ?? null,
    timed: Boolean(d.due_at),
    completed: Boolean(d.completed),
    assignee: d.assignee?.name ?? null,
    projects: (d.projects ?? []).map((p) => p.name),
    url: d.permalink_url,
    comments: (s.data ?? []).filter((x) => x.type === 'comment').map((x) => ({ who: x.created_by?.name ?? 'Someone', text: x.text ?? '', time: x.created_at })),
    subtasks: (sub.data ?? []).map((x) => ({ gid: x.gid, name: x.name || 'Untitled subtask', completed: Boolean(x.completed), due: x.due_on ?? null })),
  }
}

/* -------------------------------------------------------------------------- */
/* Changes, each from a tap in the screen's Asana view; nothing else calls them. */
/* -------------------------------------------------------------------------- */

const GID = /^\d{1,30}$/
const DAY = /^\d{4}-\d{2}-\d{2}$/
const gidOf = (gid) => {
  if (typeof gid !== 'string' || !GID.test(gid)) throw new Error(`not an Asana task id: ${gid}`)
  return gid
}

/**
 * Done or not, and/or a new due day ("YYYY-MM-DD", or null for no date; it replaces a due time too). A subtask is a
 * task, so this ticks those as well.
 */
export async function updateTask(gid, { completed, due } = {}) {
  const data = {}
  if (typeof completed === 'boolean') data.completed = completed
  if (due === null || (typeof due === 'string' && DAY.test(due))) data.due_on = due
  if (!Object.keys(data).length) throw new Error('nothing to change')
  const t = (await asana(`/tasks/${gidOf(gid)}?opt_fields=completed,due_on,due_at`, 'PUT', data)).data
  return { gid, completed: Boolean(t.completed), due: t.due_at ?? t.due_on ?? null, timed: Boolean(t.due_at) }
}

/** A comment on the task, as him. */
export async function addComment(gid, text) {
  const clean = typeof text === 'string' ? text.trim() : ''
  if (!clean || clean.length > 10_000) throw new Error('a comment is 1 to 10,000 characters')
  const c = (await asana(`/tasks/${gidOf(gid)}/stories?opt_fields=text,created_by.name,created_at`, 'POST', { text: clean })).data
  return { who: c.created_by?.name ?? 'You', text: c.text ?? clean, time: c.created_at }
}

/**
 * A new task for him in his (first) workspace, in My tasks, optionally due on a day.
 * @param {unknown} name
 * @param {string | null} [due]
 */
export async function createTask(name, due = null) {
  const clean = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : ''
  if (!clean || clean.length > 500) throw new Error('a task name is 1 to 500 characters')
  const workspace = (await asana('/users/me?opt_fields=workspaces')).data.workspaces?.[0]?.gid
  if (!workspace) throw new Error('no Asana workspace')
  const data = { name: clean, assignee: 'me', workspace, ...(typeof due === 'string' && DAY.test(due) && { due_on: due }) }
  return (await asana('/tasks?opt_fields=name', 'POST', data)).data.gid
}
