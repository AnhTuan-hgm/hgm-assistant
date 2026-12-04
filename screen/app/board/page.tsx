'use client'

import { useT, readLang, localeOf } from '@/lib/i18n'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { cx } from '@/lib/cx'
import { taskOwner } from '@/lib/agents.mjs'
import { TZ } from '@/lib/settings.mjs'

/**
 * Team board (AnhTuan's ask, 2026-11-04, step 1: read only): one table per agent with what each has on their list. Asana
 * tasks come from /api/asana/tasks (his, owner-split by lib/agents.mjs taskOwner, Sophia's late and due-today ones), the
 * agents' to-do lines from /api/todo, and the code changes handed to them from /api/agents/jobs. Nothing here writes.
 * Where the source has no such fact (a to-do line has no due date or estimate; Asana has no estimate field) the cell
 * says so with a dash, rather than a guess.
 */

type Task = {
  gid: string
  name: string
  due: string | null
  timed: boolean
  priority: string | null
  created: string | null
  notes: string
  projects: string[]
  url: string
}
type Groups = { overdue: Task[]; today: Task[]; upcoming: Task[]; none: Task[] }
type Line = { key: string; agent: string; text: string; focus?: string; project?: string; at?: string; card?: boolean }
type Usual = { low: number; high: number }
type Handed = { key: string; title: string; sub?: string; at?: string; status?: string; took?: number; usual?: Usual | null; pr?: string }
type Row = { key: string; task: string; href?: string; project: string; priority: string; due: string; created: string; estimate: string; notes: string }

const TABLE_COLUMNS = ['Task', 'Project', 'Priority', 'Due date', 'Created', 'Estimate', 'Notes']
const AGENTS: { id: string; name: string; from: string }[] = [
  { id: 'you', name: 'You (AnhTuan)', from: 'his Asana tasks' },
  { id: 'jack', name: 'Cooper', from: 'to-do lines and handed jobs' },
  { id: 'sophia', name: 'Sophia', from: 'his late and due-today Asana tasks' },
  { id: 'emma', name: 'Emma', from: 'her to-do lines' },
  { id: 'lucas', name: 'Lucas', from: 'Asana web tasks, to-do lines and handed jobs' },
  { id: 'olivia', name: 'Olivia', from: 'hub Asana tasks, to-do lines and handed jobs' },
  { id: 'leo', name: 'Leo', from: 'to-do lines and handed jobs' },
]
const JOB_AGENTS = ['jack', 'lucas', 'olivia', 'leo']
const DASH = '—'

const dayText = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString(localeOf(readLang()), { month: 'short', day: 'numeric', year: 'numeric', timeZone: TZ }) : DASH
const dueText = (t: Task) =>
  !t.due
    ? DASH
    : t.timed
      ? new Date(t.due).toLocaleString(localeOf(readLang()), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TZ })
      : new Date(`${t.due}T12:00:00`).toLocaleDateString(localeOf(readLang()), { month: 'short', day: 'numeric', year: 'numeric' })

const taskRow = (t: Task): Row => ({
  key: `asana:${t.gid}`,
  task: t.name,
  href: t.url,
  project: t.projects.join(', ') || DASH,
  priority: t.priority ?? DASH,
  due: dueText(t),
  created: dayText(t.created),
  estimate: DASH,
  notes: t.notes.trim() || DASH,
})
const lineRow = (l: Line): Row => ({
  key: `line:${l.key}`,
  task: l.text,
  project: l.project || DASH,
  priority: DASH,
  due: DASH,
  created: dayText(l.at),
  estimate: DASH,
  notes: l.focus && l.focus !== l.text ? l.focus : l.card ? 'Waiting for his tap' : DASH,
})
const handedRow = (h: Handed): Row => ({
  key: `handed:${h.key}`,
  task: h.title,
  href: h.pr || undefined,
  project: DASH,
  priority: DASH,
  due: DASH,
  created: dayText(h.at),
  estimate: h.usual ? `${h.usual.low}–${h.usual.high} min` : DASH,
  notes: [h.status, h.took ? `took ${h.took} min` : '', h.sub, h.pr ? 'PR open' : ''].filter(Boolean).join(' · ') || DASH,
})

/** The Asana tasks that go on one agent's table. */
function asanaFor(id: string, groups: Groups): Task[] {
  const all = [...groups.overdue, ...groups.today, ...groups.upcoming, ...groups.none]
  if (id === 'you') return all
  if (id === 'sophia') return [...groups.overdue, ...groups.today]
  return all.filter((t) => taskOwner(t) === id)
}

export default function BoardPage() {
  const { t: ui } = useT()
  const [groups, setGroups] = useState<Groups | null>(null)
  const [lines, setLines] = useState<Line[]>([])
  const [jobs, setJobs] = useState<Record<string, Handed[]>>({})
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState<Date | null>(null)

  const load = () =>
    Promise.all([
      fetch('/api/asana/tasks').then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, j: { error: 'Could not reach the server.' } })),
      fetch('/api/todo').then((r) => (r.ok ? r.json() : { items: [] })).catch(() => ({ items: [] })),
      ...JOB_AGENTS.map((id) =>
        fetch(`/api/agents/jobs?agent=${id}`)
          .then((r) => (r.ok ? r.json() : { handed: [] }))
          .then((j) => [id, (j.handed ?? []) as Handed[]] as const)
          .catch(() => [id, [] as Handed[]] as const),
      ),
    ]).then(([asana, todo, ...jobRes]) => {
      if (asana.ok) {
        setGroups(asana.j.groups as Groups)
        setError('')
      } else setError(`Asana: ${asana.j.error ?? 'could not load.'}`)
      setLines((todo.items ?? []) as Line[])
      setJobs(Object.fromEntries(jobRes))
      setLoaded(new Date())
    })

  // The board, and again every two minutes, like the Asana view.
  useEffect(() => {
    load()
    const id = setInterval(load, 120_000)
    return () => clearInterval(id)
  }, [])

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
      <header className="flex flex-wrap items-baseline gap-3 px-4 pt-6 pb-3 lg:px-6">
        <Link href="/asana" className="text-sm text-brand-secondary hover:underline">
          ← Asana
        </Link>
        <h1 className="text-lg font-semibold text-primary">{ui("Team board")}</h1>
        <span className="text-sm text-tertiary">
          {ui("Read only")}{loaded ? ` · ${ui('loaded', 'đã tải')} ${loaded.toLocaleTimeString(localeOf(readLang()), { hour: 'numeric', minute: '2-digit', timeZone: TZ })}` : ''}
        </span>
      </header>
      {error && <p className="mx-4 mb-3 rounded-lg bg-error-primary px-3 py-2 text-sm text-error-primary lg:mx-6">{error}</p>}
      <div className="flex flex-col gap-8 px-4 pb-10 lg:px-6">
        {AGENTS.map((a) => {
          const rows: Row[] = [
            ...(groups ? asanaFor(a.id, groups).map(taskRow) : []),
            ...lines.filter((l) => l.agent === a.id).map(lineRow),
            ...(jobs[a.id] ?? []).map(handedRow),
          ]
          return (
            <section key={a.id} aria-labelledby={`board-${a.id}`} className="min-w-0">
              <div className="mb-2 flex items-baseline gap-2">
                <h2 id={`board-${a.id}`} className="text-md font-semibold text-primary">
                  {ui(a.name)}
                </h2>
                <span className="text-sm text-tertiary tabular-nums">{rows.length}</span>
                <span className="text-sm text-tertiary">{ui("from")} {ui(a.from)}</span>
              </div>
              {rows.length === 0 ? (
                <p className="rounded-lg border border-secondary px-4 py-3 text-sm text-tertiary">
                  {a.id === 'jack' ? ui("Cooper has no list of his own yet.") : ui("Nothing on the list.")}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-secondary">
                  <table className="w-full min-w-[56rem] text-left text-sm">
                    <thead className="bg-secondary text-xs font-medium text-tertiary uppercase">
                      <tr>
                        {TABLE_COLUMNS.map((c) => (
                          <th key={c} scope="col" className="px-3 py-2 font-medium">
                            {ui(c)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={r.key} className={cx('border-t border-secondary align-top', i % 2 === 1 && 'bg-secondary_subtle')}>
                          <td className="px-3 py-2 font-medium text-primary">
                            {r.href ? (
                              <a href={r.href} target="_blank" rel="noreferrer" className="hover:underline">
                                {r.task}
                              </a>
                            ) : (
                              r.task
                            )}
                          </td>
                          <td className="px-3 py-2 text-secondary">{r.project}</td>
                          <td className="px-3 py-2 text-secondary tabular-nums">{r.priority}</td>
                          <td className="px-3 py-2 text-secondary tabular-nums">{r.due}</td>
                          <td className="px-3 py-2 text-secondary tabular-nums">{r.created}</td>
                          <td className="px-3 py-2 text-secondary tabular-nums">{r.estimate}</td>
                          <td className="max-w-md px-3 py-2 text-tertiary">
                            <span className="line-clamp-3 whitespace-pre-line">{r.notes}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )
        })}
      </div>
    </main>
  )
}
