'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, CheckCircle, LinkExternal01 } from '@untitledui/icons'
import { cx } from '@/lib/cx'

type Task = { gid: string; name: string; due: string | null; timed: boolean; projects: string[]; url: string; workspace: string }
type Groups = { overdue: Task[]; today: Task[]; upcoming: Task[]; none: Task[] }
type Detail = Task & { notes: string; completed: boolean; assignee: string | null; comments: { who: string; text: string; time: string }[] }

const SECTIONS: [keyof Groups, string][] = [
  ['overdue', 'Overdue'],
  ['today', 'Today'],
  ['upcoming', 'Upcoming'],
  ['none', 'No date'],
]
const dueLabel = (t: { due: string | null; timed: boolean }) =>
  !t.due
    ? ''
    : t.timed
      ? new Date(t.due).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Toronto' })
      : new Date(`${t.due}T12:00:00`).toLocaleDateString([], { month: 'short', day: 'numeric' })

/**
 * AnhTuan's Asana tasks inside the screen (2026-10-16: Asana refuses to be framed, X-Frame-Options SAMEORIGIN, so this
 * is the screen's own view over the Asana API with his personal access token; lib/asana.mjs). Open tasks grouped by
 * due day in Toronto, and the chosen one's notes and comments. View only: changes happen in Asana.
 */
export default function AsanaPage() {
  return (
    <Suspense fallback={null}>
      <AsanaView />
    </Suspense>
  )
}

function AsanaView() {
  const router = useRouter()
  const current = useSearchParams().get('task')
  const [groups, setGroups] = useState<Groups | null>(null)
  const [error, setError] = useState('')

  // The list, and again every two minutes.
  useEffect(() => {
    const load = () =>
      fetch('/api/asana/tasks')
        .then((r) => r.json().then((j) => (r.ok ? (setGroups(j.groups), setError('')) : setError(j.error ?? 'Could not load Asana.'))))
        .catch(() => setError('Could not reach the server.'))
    load()
    const id = setInterval(load, 120_000)
    return () => clearInterval(id)
  }, [])
  const choose = (gid: string | null) => router.replace(gid ? `/asana?task=${gid}` : '/asana')
  const count = groups ? Object.values(groups).reduce((n, g) => n + g.length, 0) : 0

  return (
    <main className="flex min-h-0 min-w-0 flex-1">
      <nav
        aria-label="Asana tasks"
        className={cx('flex w-full min-w-0 flex-col border-secondary lg:w-96 lg:shrink-0 lg:border-r', current && 'hidden lg:flex')}
      >
        <header className="flex items-baseline gap-2 px-4 pt-6 pb-3">
          <h1 className="text-lg font-semibold text-primary">Asana</h1>
          {groups && <span className="text-sm text-tertiary">{count} open</span>}
        </header>
        {error && <p className="px-4 py-2 text-sm text-error-primary">{error}</p>}
        {!groups && !error && <p className="px-4 py-2 text-sm text-tertiary">Loading…</p>}
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {groups &&
            SECTIONS.map(([key, title]) =>
              groups[key].length ? (
                <section key={key} className="mb-3">
                  <h2 className={cx('px-3 pt-2 pb-1 text-xs font-semibold', key === 'overdue' ? 'text-error-primary' : 'text-quaternary')}>
                    {title} · {groups[key].length}
                  </h2>
                  <ul>
                    {groups[key].map((t) => (
                      <li key={t.gid}>
                        <button
                          type="button"
                          aria-current={t.gid === current ? 'page' : undefined}
                          onClick={() => choose(t.gid)}
                          className={cx(
                            'flex w-full cursor-pointer items-start gap-3 rounded-md px-3 py-2 text-left outline-focus-ring hover:bg-primary_hover focus-visible:outline-2',
                            t.gid === current && 'bg-secondary hover:bg-secondary_hover',
                          )}
                        >
                          <CheckCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-tertiary" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm text-secondary">{t.name}</span>
                            {t.projects.length > 0 && <span className="block truncate text-xs text-quaternary">{t.projects.join(', ')}</span>}
                          </span>
                          {t.due && <span className={cx('shrink-0 text-xs', key === 'overdue' ? 'text-error-primary' : 'text-tertiary')}>{dueLabel(t)}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null,
            )}
          {groups && count === 0 && <p className="px-3 py-2 text-sm text-tertiary">Nothing open. Nice.</p>}
        </div>
      </nav>
      {current ? (
        <TaskPanel key={current} gid={current} onBack={() => choose(null)} />
      ) : (
        <p className="hidden flex-1 items-center justify-center text-sm text-tertiary lg:flex">Pick a task on the left.</p>
      )}
    </main>
  )
}

/** One task: its notes, where it lives, and its comments. */
function TaskPanel({ gid, onBack }: { gid: string; onBack: () => void }) {
  const [task, setTask] = useState<Detail | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    fetch(`/api/asana/task?gid=${gid}`)
      .then((r) => r.json().then((j) => (r.ok ? setTask(j.task) : setError(j.error ?? 'Could not load the task.'))))
      .catch(() => setError('Could not reach the server.'))
  }, [gid])

  return (
    <section aria-label={task?.name ?? 'Task'} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b border-secondary px-4 py-3 md:px-6">
        <button
          type="button"
          aria-label="All tasks"
          onClick={onBack}
          className="flex size-8 items-center justify-center rounded-md text-secondary hover:bg-primary_hover lg:hidden"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
        </button>
        <h2 className="min-w-0 flex-1 text-md font-semibold text-primary">{task?.name ?? ''}</h2>
        {task?.url && (
          <a
            href={task.url}
            target="_blank"
            rel="noreferrer"
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
          >
            <LinkExternal01 aria-hidden="true" className="size-4" />
            Open in Asana
          </a>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6">
        {error && <p className="text-sm text-error-primary">{error}</p>}
        {!task && !error && <p className="text-sm text-tertiary">Loading…</p>}
        {task && (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
              <dt className="text-tertiary">Due</dt>
              <dd className="text-secondary">{dueLabel(task) || 'No date'}</dd>
              <dt className="text-tertiary">Project</dt>
              <dd className="text-secondary">{task.projects.join(', ') || 'My tasks'}</dd>
              {task.assignee && (
                <>
                  <dt className="text-tertiary">Assignee</dt>
                  <dd className="text-secondary">{task.assignee}</dd>
                </>
              )}
            </dl>
            {task.notes && <p className="mt-5 text-sm break-words whitespace-pre-wrap text-secondary">{task.notes}</p>}
            <h3 className="mt-6 text-xs font-semibold text-quaternary">Comments · {task.comments.length}</h3>
            <ul className="mt-2 flex flex-col gap-3">
              {task.comments.map((c, i) => (
                <li key={i} className="text-sm">
                  <span className="font-semibold text-primary">{c.who}</span>
                  <span className="ml-2 text-xs text-quaternary">
                    {new Date(c.time).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </span>
                  <p className="mt-0.5 break-words whitespace-pre-wrap text-secondary">{c.text}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}
