'use client'

import { useT, readLang, localeOf } from '@/lib/i18n'
import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, CheckCircle, LinkExternal01, Plus } from '@untitledui/icons'
import { cx } from '@/lib/cx'
import { TZ } from '@/lib/settings.mjs'

type Task = { gid: string; name: string; due: string | null; timed: boolean; projects: string[]; url: string; workspace: string }
type Groups = { overdue: Task[]; today: Task[]; upcoming: Task[]; none: Task[] }
type Sub = { gid: string; name: string; completed: boolean; due: string | null }
type Detail = Task & { notes: string; completed: boolean; assignee: string | null; comments: { who: string; text: string; time: string }[]; subtasks: Sub[] }

const SECTIONS: [keyof Groups, string][] = [
  ['overdue', 'Overdue'],
  ['today', 'Today'],
  ['upcoming', 'Upcoming'],
  ['none', 'No date'],
]
// Which sections show (AnhTuan's Loom, 2026-10-28: "today work, or filters"); his to-do's side panel opens on Today.
const FILTERS: [string, string, (keyof Groups)[]][] = [
  ['all', 'All', ['overdue', 'today', 'upcoming', 'none']],
  ['today', 'Today', ['overdue', 'today']],
  ['upcoming', 'Upcoming', ['upcoming']],
  ['none', 'No date', ['none']],
]
const dueLabel = (t: { due: string | null; timed: boolean }) =>
  !t.due
    ? ''
    : t.timed
      ? new Date(t.due).toLocaleString(localeOf(readLang()), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TZ })
      : new Date(`${t.due}T12:00:00`).toLocaleDateString(localeOf(readLang()), { month: 'short', day: 'numeric' })
/** The due day as a date input wants it, in Toronto. */
const dueDay = (t: { due: string | null; timed: boolean }) =>
  !t.due ? '' : t.timed ? new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(t.due)) : t.due
const send = (url: string, method: string, body: unknown) =>
  fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => {
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.error ?? 'Asana did not take that. Try again.')
    return j
  })
const input = 'rounded-lg bg-primary_hover px-3 text-sm text-primary outline-hidden placeholder:text-tertiary focus:ring-2 focus:ring-brand [color-scheme:dark]'

/** The round tick: done or not, at a tap (AnhTuan, 2026-10-16: "can I mark it done here as well"). */
function Tick({ done, name, onToggle }: { done: boolean; name: string; onToggle: () => void }) {
  const { t: ui } = useT()
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={`${done ? ui('Mark not done', 'Đánh dấu chưa xong') : ui('Mark done', 'Đánh dấu đã xong')}: ${name}`}
      onClick={onToggle}
      className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full outline-focus-ring hover:bg-white/8 focus-visible:outline-2"
    >
      <CheckCircle aria-hidden="true" className={cx('size-4', done ? 'text-fg-success-primary' : 'text-tertiary hover:text-fg-success-primary')} />
    </button>
  )
}

/**
 * AnhTuan's Asana tasks inside the screen (2026-10-16: Asana refuses to be framed, X-Frame-Options SAMEORIGIN, so this
 * is the screen's own view over the Asana API with his personal access token; lib/asana.mjs). Open tasks grouped by
 * due day in Toronto, and the chosen one's notes, subtasks and comments. What he would open Asana for happens here, at
 * his tap: tick done (tap again to undo until the list reloads), due date, comments, subtasks, Add a task. No deletes.
 */
export default function AsanaPage() {
  return (
    <Suspense fallback={null}>
      <AsanaView />
    </Suspense>
  )
}

function AsanaView() {
  const { t: ui } = useT()
  const router = useRouter()
  const params = useSearchParams()
  const current = params.get('task')
  const [view, setView] = useState(() => (FILTERS.some(([k]) => k === params.get('view')) ? params.get('view')! : 'all'))
  const shown = FILTERS.find(([k]) => k === view)![2]
  const [groups, setGroups] = useState<Groups | null>(null)
  const [error, setError] = useState('')
  const [done, setDone] = useState(() => new Map<string, boolean>()) // ticks made here, over what Asana last said
  const [name, setName] = useState('')
  const [due, setDue] = useState('')
  const [adding, setAdding] = useState(false)

  const load = () =>
    fetch('/api/asana/tasks')
      .then((r) => r.json().then((j) => (r.ok ? (setGroups(j.groups), setError('')) : setError(j.error ?? 'Could not load Asana.'))))
      .catch(() => setError('Could not reach the server.'))
  // The list, and again every two minutes; a task ticked done here leaves it then.
  useEffect(() => {
    load()
    const id = setInterval(load, 120_000)
    return () => clearInterval(id)
  }, [])
  const choose = (gid: string | null) => router.replace(gid ? `/asana?task=${gid}` : '/asana')
  const count = groups ? Object.values(groups).reduce((n, g) => n + g.length, 0) : 0
  const ticked = (gid: string, fallback = false) => done.get(gid) ?? fallback
  const set = (gid: string, value: boolean) => setDone((m) => new Map(m).set(gid, value))
  const toggle = async (gid: string, fallback = false) => {
    const next = !ticked(gid, fallback)
    set(gid, next)
    try {
      await send('/api/asana/task', 'PATCH', { gid, completed: next })
      setError('')
    } catch (err) {
      set(gid, !next)
      setError((err as Error).message)
    }
  }
  const add = async () => {
    if (!name.trim() || adding) return
    setAdding(true)
    try {
      await send('/api/asana/tasks', 'POST', { name, due: due || null })
      setName('')
      setDue('')
      setError('')
      load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setAdding(false)
    }
  }

  return (
    <main className="flex min-h-0 min-w-0 flex-1">
      <nav
        aria-label={ui("Asana tasks")}
        className={cx('flex w-full min-w-0 flex-col border-secondary lg:w-96 lg:shrink-0 lg:border-r', current && 'hidden lg:flex')}
      >
        <header className="flex items-baseline gap-2 px-4 pt-6 pb-3">
          <h1 className="text-lg font-semibold text-primary">Asana</h1>
          {groups && <span className="text-sm text-tertiary">{count} {ui("open")}</span>}
          <a href="/board" className="ml-auto text-sm text-brand-secondary hover:underline">
            {ui("Team board")}
          </a>
        </header>
        <form
          className="mx-3 mb-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg bg-primary_hover px-3 focus-within:ring-2 focus-within:ring-brand">
            <Plus aria-hidden="true" className="size-4 shrink-0 text-tertiary" />
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={500}
              placeholder={ui("Add a task, Enter to save")}
              aria-label={ui("New task name")}
              className="min-w-0 flex-1 bg-transparent text-sm text-primary outline-hidden placeholder:text-tertiary"
            />
          </label>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label={ui("New task due date")} className={cx(input, 'h-9 w-36')} />
        </form>
        <div role="group" aria-label={ui("Show")} className="mx-3 mb-2 flex flex-wrap gap-1.5">
          {FILTERS.map(([key, label, keys]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={cx(
                'cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-primary outline-focus-ring ring-inset focus-visible:outline-2',
                view === key ? 'bg-secondary text-primary' : 'text-tertiary hover:bg-primary_hover hover:text-secondary',
              )}
            >
              {ui(label)}
              {groups && <span className="ml-1 font-normal">{keys.reduce((n, k) => n + groups[k].length, 0)}</span>}
            </button>
          ))}
        </div>
        {error && <p className="px-4 py-2 text-sm text-error-primary">{ui(error)}</p>}
        {!groups && !error && <p className="px-4 py-2 text-sm text-tertiary">{ui("Loading…")}</p>}
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {groups &&
            SECTIONS.filter(([key]) => shown.includes(key)).map(([key, title]) =>
              groups[key].length ? (
                <section key={key} className="mb-3">
                  <h2 className={cx('px-3 pt-2 pb-1 text-xs font-semibold', key === 'overdue' ? 'text-error-primary' : 'text-quaternary')}>
                    {ui(title)} · {groups[key].length}
                  </h2>
                  <ul>
                    {groups[key].map((t) => (
                      <li
                        key={t.gid}
                        className={cx(
                          'flex items-start gap-1 rounded-md pl-1.5 hover:bg-primary_hover',
                          t.gid === current && 'bg-secondary hover:bg-secondary_hover',
                        )}
                      >
                        <span className="pt-1.5">
                          <Tick done={ticked(t.gid)} name={t.name} onToggle={() => toggle(t.gid)} />
                        </span>
                        <button
                          type="button"
                          aria-current={t.gid === current ? 'page' : undefined}
                          onClick={() => choose(t.gid)}
                          className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-md py-2 pr-3 pl-1 text-left outline-focus-ring focus-visible:outline-2"
                        >
                          <span className="min-w-0 flex-1">
                            <span className={cx('block text-sm', ticked(t.gid) ? 'text-quaternary line-through' : 'text-secondary')}>{t.name}</span>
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
          {groups && count === 0 && <p className="px-3 py-2 text-sm text-tertiary">{ui("Nothing open. Nice.")}</p>}
          {groups && count > 0 && shown.every((k) => !groups[k].length) && <p className="px-3 py-2 text-sm text-tertiary">{ui("Nothing here.")}</p>}
        </div>
      </nav>
      {current ? (
        <TaskPanel key={current} gid={current} ticked={ticked} onToggle={toggle} onChanged={load} onBack={() => choose(null)} />
      ) : (
        <p className="hidden flex-1 items-center justify-center text-sm text-tertiary lg:flex">{ui("Pick a task on the left.")}</p>
      )}
    </main>
  )
}

/** One task: done or not, its due day, notes, subtasks to tick, and comments with a box to add one. */
function TaskPanel({
  gid,
  ticked,
  onToggle,
  onChanged,
  onBack,
}: {
  gid: string
  ticked: (gid: string, fallback?: boolean) => boolean
  onToggle: (gid: string, fallback?: boolean) => void
  onChanged: () => void
  onBack: () => void
}) {
  const { t: ui } = useT()
  const [task, setTask] = useState<Detail | null>(null)
  const [error, setError] = useState('')
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    fetch(`/api/asana/task?gid=${gid}`)
      .then((r) => r.json().then((j) => (r.ok ? setTask(j.task) : setError(j.error ?? 'Could not load the task.'))))
      .catch(() => setError('Could not reach the server.'))
  }, [gid])
  const isDone = task ? ticked(gid, task.completed) : false

  const setDue = async (due: string | null) => {
    try {
      const { task: t } = await send('/api/asana/task', 'PATCH', { gid, due })
      setTask((x) => x && { ...x, due: t.due, timed: t.timed })
      setError('')
      onChanged() // it may move between Overdue, Today, Upcoming and No date
    } catch (err) {
      setError((err as Error).message)
    }
  }
  const post = async () => {
    if (!comment.trim() || busy) return
    setBusy(true)
    try {
      const { comment: c } = await send('/api/asana/task', 'POST', { gid, comment })
      setTask((x) => x && { ...x, comments: [...x.comments, c] })
      setComment('')
      setError('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label={task?.name ?? ui("Task")} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b border-secondary px-4 py-3 md:px-6">
        <button
          type="button"
          aria-label={ui("All tasks")}
          onClick={onBack}
          className="flex size-8 items-center justify-center rounded-md text-secondary hover:bg-primary_hover lg:hidden"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
        </button>
        <h2 className={cx('min-w-0 flex-1 text-md font-semibold', isDone ? 'text-tertiary line-through' : 'text-primary')}>{task?.name ?? ''}</h2>
        {task && (
          <button
            type="button"
            aria-pressed={isDone}
            onClick={() => onToggle(gid, task.completed)}
            className={cx(
              'flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 outline-focus-ring ring-inset focus-visible:outline-2',
              isDone
                ? 'bg-success-primary text-success-primary ring-fg-success-primary/40'
                : 'text-secondary ring-primary hover:bg-primary_hover hover:text-primary',
            )}
          >
            <CheckCircle aria-hidden="true" className="size-4" />
            {isDone ? ui("Done") : ui('Mark done', 'Đánh dấu đã xong')}
          </button>
        )}
        {task?.url && (
          <a
            href={task.url}
            target="_blank"
            rel="noreferrer"
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
          >
            <LinkExternal01 aria-hidden="true" className="size-4" />
            {ui("Open in Asana")}
          </a>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6">
        <div className="mx-auto w-full max-w-180">
          {error && <p className="mb-3 text-sm text-error-primary">{ui(error)}</p>}
          {!task && !error && <p className="text-sm text-tertiary">{ui("Loading…")}</p>}
          {task && (
            <>
              <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 text-sm">
                <dt className="text-tertiary">{ui("Due")}</dt>
                <dd className="flex items-center gap-2">
                  <input
                    type="date"
                    value={dueDay(task)}
                    onChange={(e) => setDue(e.target.value || null)}
                    aria-label={ui("Due date")}
                    className={cx(input, 'h-8 w-40')}
                  />
                  {task.timed && <span className="text-xs text-tertiary">{dueLabel(task)} {ui("(a new day replaces the time)")}</span>}
                  {task.due && (
                    <button type="button" onClick={() => setDue(null)} className="cursor-pointer text-xs text-tertiary hover:text-primary">
                      {ui("Clear")}
                    </button>
                  )}
                </dd>
                <dt className="text-tertiary">{ui("Project")}</dt>
                <dd className="text-secondary">{task.projects.join(', ') || ui('My tasks', 'Việc của anh')}</dd>
                {task.assignee && (
                  <>
                    <dt className="text-tertiary">{ui("Assignee")}</dt>
                    <dd className="text-secondary">{task.assignee}</dd>
                  </>
                )}
              </dl>
              {task.notes && <p className="mt-5 text-sm break-words whitespace-pre-wrap text-secondary">{task.notes}</p>}

              {task.subtasks.length > 0 && (
                <>
                  <h3 className="mt-6 text-xs font-semibold text-quaternary">
                    {ui("Subtasks ·")} {task.subtasks.filter((s) => ticked(s.gid, s.completed)).length} {ui("of")} {task.subtasks.length} {ui("done")}
                  </h3>
                  <ul className="mt-1">
                    {task.subtasks.map((s) => (
                      <li key={s.gid} className="flex items-center gap-2 py-0.5 text-sm">
                        <Tick done={ticked(s.gid, s.completed)} name={s.name} onToggle={() => onToggle(s.gid, s.completed)} />
                        <span className={ticked(s.gid, s.completed) ? 'text-quaternary line-through' : 'text-secondary'}>{s.name}</span>
                        {s.due && <span className="text-xs text-tertiary">{dueLabel({ due: s.due, timed: false })}</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <h3 className="mt-6 text-xs font-semibold text-quaternary">{ui("Comments ·")} {task.comments.length}</h3>
              <ul className="mt-2 flex flex-col gap-3">
                {task.comments.map((c, i) => (
                  <li key={i} className="text-sm">
                    <span className="font-semibold text-primary">{c.who}</span>
                    <span className="ml-2 text-xs text-quaternary">
                      {new Date(c.time).toLocaleString(localeOf(readLang()), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                    </span>
                    <p className="mt-0.5 break-words whitespace-pre-wrap text-secondary">{c.text}</p>
                  </li>
                ))}
              </ul>
              <form
                className="mt-4 flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  post()
                }}
              >
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault()
                      post()
                    }
                  }}
                  rows={2}
                  maxLength={10_000}
                  aria-label={ui("Add a comment")}
                  placeholder={ui("Add a comment. Cmd+Enter to post.")}
                  className={cx(input, 'min-h-10 min-w-0 flex-1 resize-y py-2')}
                />
                <button
                  type="submit"
                  disabled={!comment.trim() || busy}
                  className="h-10 shrink-0 cursor-pointer rounded-lg bg-brand-solid px-4 text-sm font-semibold text-primary_on-brand outline-focus-ring hover:bg-brand-solid_hover focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {ui("Comment")}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
