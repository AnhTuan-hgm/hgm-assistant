'use client'

import { useEffect, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Clock } from '@untitledui/icons'
import { Mark, type Agent } from '@/components/agent-orbit'
import { AGENTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { addDays, calendarItems, dayOf, weekOf } from '@/lib/team-calendar.mjs'

type Item = { key: string; kind: 'due' | 'done' | 'scheduled'; agent: string; title: string; url?: string; chat?: string; late?: boolean; at?: string }
type Groups = Record<'overdue' | 'today' | 'upcoming' | 'none', { gid: string; name: string; due: string; url: string; projects: string[] }[]>

const byId = Object.fromEntries(AGENTS.map((a) => [a.id, a])) as Record<string, Agent>
const label = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts })
const BUTTON =
  'flex h-9 cursor-pointer items-center justify-center rounded-lg px-3 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2'

/** "Nov 8 – 14, 2026", or across a month "Nov 29 – Dec 5, 2026". */
function range(week: string[]) {
  const [a, b] = [week[0], week[6]]
  const sameMonth = a.slice(0, 7) === b.slice(0, 7)
  return `${label(a, { month: 'short', day: 'numeric' })} – ${label(b, sameMonth ? { day: 'numeric' } : { month: 'short', day: 'numeric' })}, ${label(b, { year: 'numeric' })}`
}

/** One thing on a day: a task due on an agent's list (a link to it in Asana), or a job they finished (its chat, when it has one). */
function Chip({ item, onOpenChat }: { item: Item; onOpenChat?: (agent: string, chat: string) => void }) {
  const a = byId[item.agent]
  const look =
    item.kind === 'done'
      ? 'bg-utility-green-50 text-utility-green-700 ring-utility-green-200'
      : item.kind === 'scheduled'
        ? 'bg-utility-purple-50 text-utility-purple-700 ring-utility-purple-200'
        : item.late
          ? 'bg-utility-red-50 text-utility-red-700 ring-utility-red-200'
          : 'bg-utility-blue-50 text-utility-blue-700 ring-utility-blue-200'
  const time = item.kind === 'scheduled' && item.at ? new Date(item.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''
  const body = (
    <>
      {a ? <Mark agent={a} className="size-4 shrink-0" /> : null}
      {item.kind === 'done' && <Check aria-hidden="true" className="size-3 shrink-0" />}
      {item.kind === 'scheduled' && <Clock aria-hidden="true" className="size-3 shrink-0" />}
      <span className="line-clamp-2 min-w-0 text-left break-words">
        {time && <span className="font-semibold">{time} · </span>}
        {item.title}
      </span>
    </>
  )
  const cls = cx('flex w-full items-start gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium ring-1 outline-focus-ring ring-inset focus-visible:outline-2', look)
  const who = `${a?.name ?? item.agent}: ${item.kind === 'done' ? 'finished' : item.kind === 'scheduled' ? `set for ${time}` : item.late ? 'late' : 'due'}, ${item.title}`
  if (item.kind === 'due' && item.url)
    return (
      <a href={item.url} target="_blank" rel="noreferrer" title={who} className={cx(cls, 'hover:brightness-95')}>
        {body}
      </a>
    )
  if (item.chat && onOpenChat)
    return (
      <button type="button" title={`${who}. Click to open its chat.`} onClick={() => onOpenChat(item.agent, item.chat ?? '')} className={cx(cls, 'cursor-pointer hover:brightness-95')}>
        {body}
      </button>
    )
  return (
    <span title={who} className={cls}>
      {body}
    </span>
  )
}

/**
 * The AI team's calendar (AnhTuan's Loom "Agent features, calendar and designer overview", 2026-11-09, after the Advice
 * Team's): a week, Sunday first, with what is due on each agent's list (his Asana tasks, red once late) and what each
 * finished (green, their reports), one agent or everyone, and what has no date yet beside it (lib/team-calendar.mjs).
 * Tasks are his own open ones from Asana, read when it opens and on Refresh; reports from the start of the week shown.
 */
export function TeamCalendar({ onOpenChat, className, agent, version = 0 }: { onOpenChat?: (agent: string, chat: string) => void; className?: string; agent?: string; version?: number }) {
  const today = dayOf(new Date().toISOString())
  const [start, setStart] = useState(() => weekOf(today)[0])
  const week = weekOf(start)
  const [pick, setOnly] = useState('')
  const only = agent ?? pick // on an agent's own page, theirs alone
  const [groups, setGroups] = useState<Groups | null>(null)
  const [reports, setReports] = useState<{ id: string; at: string; agent: string; chat: string; asked: string; said: string }[]>([])
  const [error, setError] = useState('')
  const [n, setN] = useState(0) // Refresh
  useEffect(() => {
    fetch('/api/asana/tasks')
      .then(async (r) => {
        const j = await r.json()
        if (!r.ok) throw new Error(j.error ?? 'Could not read Asana.')
        setGroups(j.groups)
        setError('')
      })
      .catch((err: Error) => setError(err.message))
  }, [n])
  // what he scheduled for each agent at a time (lib/queue.mjs), read again when their page schedules one (`version`)
  const [queues, setQueues] = useState<Record<string, { id: string; text: string; when?: string }[]>>({})
  useEffect(() => {
    fetch('/api/agents/queue?all=1')
      .then((r) => (r.ok ? r.json() : { queues: {} }))
      .then((j) => setQueues(j.queues))
      .catch(() => {})
  }, [n, version])
  useEffect(() => {
    // a day early: a Toronto day starts before UTC's
    fetch(`/api/agents/reports?since=${encodeURIComponent(`${addDays(start, -1)}T00:00:00Z`)}`)
      .then((r) => (r.ok ? r.json() : { reports: [] }))
      .then((j) => setReports(j.reports))
      .catch(() => {})
  }, [start, n])
  const { days, undated } = calendarItems(groups, reports, today, queues) as { days: Record<string, Item[]>; undated: Item[] }
  const mine = (list: Item[] = []) => (only ? list.filter((i) => i.agent === only) : list)
  const someone = new Set([...Object.values(days).flat(), ...undated].map((i) => i.agent))
  return (
    <section aria-label="Team calendar" className={cx('@container flex min-w-0 flex-col gap-4', className)}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-56 flex-1">
          <h2 className="text-lg font-semibold text-primary">{range(week)}</h2>
          <p className="text-sm text-tertiary">{agent ? 'What is due on their list, set for a time, and what they finished' : "What is due on each agent's list, set for a time, and what they finished"}</p>
        </div>
        <button type="button" onClick={() => setStart(weekOf(today)[0])} className={BUTTON}>
          Today
        </button>
        <div className="flex gap-1">
          <button type="button" aria-label="Last week" onClick={() => setStart(addDays(start, -7))} className={cx(BUTTON, 'w-9 px-0')}>
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <button type="button" aria-label="Next week" onClick={() => setStart(addDays(start, 7))} className={cx(BUTTON, 'w-9 px-0')}>
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </div>
        <button type="button" onClick={() => setN(n + 1)} className={BUTTON}>
          Refresh
        </button>
      </div>
      {/* one agent or everyone, as the Advice Team's "Only Laura" */}
      {!agent && (
      <div role="group" aria-label="Whose" className="flex flex-wrap gap-1.5">
        {[{ id: '', name: 'Everyone' }, ...AGENTS.filter((a) => someone.has(a.id))].map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={only === a.id}
            onClick={() => setOnly(a.id)}
            className={cx(
              'flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-sm font-medium outline-focus-ring ring-inset focus-visible:outline-2',
              only === a.id ? 'bg-brand-solid text-primary_on-brand' : 'text-secondary ring-1 ring-primary hover:bg-primary_hover',
            )}
          >
            {a.id && <Mark agent={byId[a.id]} className="size-5" />}
            {a.name}
          </button>
        ))}
      </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-error-primary">
          Asana: {error}
        </p>
      )}
      <div className="flex min-w-0 flex-col gap-4 @min-[64rem]:flex-row">
        <div className="min-w-0 flex-1 rounded-xl ring-1 ring-secondary">
          <ol className="grid grid-cols-1 divide-y divide-secondary @min-[46rem]:grid-cols-7 @min-[46rem]:divide-x @min-[46rem]:divide-y-0">
            {week.map((day) => (
              <li key={day} aria-label={label(day, { weekday: 'long', month: 'long', day: 'numeric' })} className={cx('flex min-w-0 flex-col @min-[46rem]:min-h-64', day === today && 'bg-primary_hover')}>
                <p className="flex items-center justify-between border-b border-secondary px-2 py-2 text-xs font-medium text-tertiary">
                  {label(day, { weekday: 'short' })}
                  <span className={cx('flex size-7 items-center justify-center rounded-full text-sm font-semibold', day === today ? 'bg-brand-solid text-primary_on-brand' : 'text-primary')}>
                    {Number(day.slice(8))}
                  </span>
                </p>
                {!mine(days[day]).length && <p className="px-2 py-1.5 text-xs text-quaternary @min-[46rem]:hidden">Nothing</p>}
                <ul className="flex flex-col gap-1 p-1.5 empty:hidden">
                  {mine(days[day]).map((i) => (
                    <li key={i.key}>
                      <Chip item={i} onOpenChat={onOpenChat} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
        <aside aria-label="Not dated yet" className="flex w-full shrink-0 flex-col gap-2 @min-[64rem]:w-60">
          <h3 className="text-sm font-semibold text-primary">
            Not dated yet <span className="font-normal text-tertiary">· {mine(undated).length}</span>
          </h3>
          {groups && !mine(undated).length && <p className="text-sm text-tertiary">Every task has a date.</p>}
          <ul className="flex flex-col gap-1">
            {mine(undated).map((i) => (
              <li key={i.key}>
                <Chip item={i} />
              </li>
            ))}
          </ul>
        </aside>
      </div>
      {!groups && !error && <p className="text-sm text-tertiary">Reading Asana…</p>}
    </section>
  )
}
