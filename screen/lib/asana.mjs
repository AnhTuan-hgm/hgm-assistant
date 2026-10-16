import fs from 'node:fs'
import path from 'node:path'

/**
 * AnhTuan's Asana tasks for the screen's Asana view (app/asana, 2026-10-16): Asana refuses to be framed, so the screen
 * reads his tasks with a personal access token instead. Read only. The token is ASANA_TOKEN (or ASANA_PAT,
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

async function asana(p) {
  const token = asanaToken()
  if (!token) throw new Error('No Asana token yet: save ASANA_TOKEN=… in .env.local')
  const r = await fetch(API + p, { headers: { authorization: `Bearer ${token}`, accept: 'application/json' } })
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
export const torontoDay = (iso) => (iso.length === 10 ? iso : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date(iso)))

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

/** His open tasks in every workspace, with what the list shows: name, due, projects, link. */
export async function myTasks() {
  const me = (await asana('/users/me?opt_fields=name,workspaces.name')).data
  const tasks = []
  for (const w of me.workspaces ?? []) {
    let offset = ''
    do {
      const q = `assignee=me&workspace=${w.gid}&completed_since=now&limit=100&opt_fields=name,due_on,due_at,projects.name,permalink_url${offset ? `&offset=${encodeURIComponent(offset)}` : ''}`
      const j = await asana(`/tasks?${q}`)
      for (const t of j.data ?? []) {
        tasks.push({
          gid: t.gid,
          name: t.name || 'Untitled task',
          due: t.due_at ?? t.due_on ?? null,
          timed: Boolean(t.due_at),
          projects: (t.projects ?? []).map((p) => p.name),
          url: t.permalink_url,
          workspace: w.name,
        })
      }
      offset = j.next_page?.offset ?? ''
    } while (offset && tasks.length < 2000)
  }
  return tasks
}

/** One task in full: notes, who, where, and its comments, oldest first. */
export async function taskDetail(gid) {
  if (typeof gid !== 'string' || !/^\d{1,30}$/.test(gid)) throw new Error(`not an Asana task id: ${gid}`)
  const [t, s] = await Promise.all([
    asana(`/tasks/${gid}?opt_fields=name,notes,due_on,due_at,completed,assignee.name,projects.name,permalink_url,created_at,modified_at`),
    asana(`/tasks/${gid}/stories?opt_fields=type,resource_subtype,text,created_by.name,created_at&limit=100`),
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
  }
}
