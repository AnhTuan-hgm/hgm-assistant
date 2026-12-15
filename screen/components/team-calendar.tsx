'use client'

import { useEffect, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Clock } from '@untitledui/icons'
import { Mark, type Agent } from '@/components/agent-orbit'
import { AGENTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import type { Lang } from '@/lib/frame'
import { localeOf, readLang, useT } from '@/lib/i18n'
import { addDays, calendarItems, dayOf, weekOf } from '@/lib/team-calendar.mjs'

type Item = { key: string; kind: 'due' | 'done' | 'scheduled'; agent: string; title: string; url?: string; chat?: string; late?: boolean; at?: string }
type Groups = Record<'overdue' | 'today' | 'upcoming' | 'none', { gid: string; name: string; due: string; url: string; projects: string[] }[]>

const byId = Object.fromEntries(AGENTS.map((a) => [a.id, a])) as Record<string, Agent>
const label = (day: string, opts: Intl.DateTimeFormatOptions, lang: Lang) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(localeOf(lang), { timeZone: 'UTC', ...opts })
const BUTTON =
  'flex h-9 cursor-pointer items-center justify-center rounded-lg px-3 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2'

/** "Nov 8 – 14, 2026", or across a month "Nov 29 – Dec 5, 2026". */
function range(week: string[], lang: Lang) {
  const [a, b] = [week[0], week[6]]
  const sameMonth = a.slice(0, 7) === b.slice(0, 7)
  return `${label(a, { month: 'short', day: 'numeric' }, lang)} – ${label(b, sameMonth ? { day: 'numeric' } : { month: 'short', day: 'numeric' }, lang)}, ${label(b, { year: 'numeric' }, lang)}`
}

// Each state's colour: a chip's on the team's week, a small mark's on an agent's own.
const TONE = {
  done: { chip: 'bg-utility-green-50 text-utility-green-700 ring-utility-green-200', mark: 'bg-utility-green-500' },
  scheduled: { chip: 'bg-utility-purple-50 text-utility-purple-700 ring-utility-purple-200', mark: 'bg-utility-purple-500' },
  late: { chip: 'bg-utility-red-50 text-utility-red-700 ring-utility-red-200', mark: 'bg-utility-red-500' },
  due: { chip: 'bg-utility-blue-50 text-utility-blue-700 ring-utility-blue-200', mark: 'bg-utility-blue-500' },
}

/**
 * One thing on a day: a task due on an agent's list (a link to it in Asana), or a job they finished (its chat, when it has
 * one). `plain` is a row of an agent's own week (AnhTuan's Loom of 2026-11-26, the coloured boxes "quite messy", the chat
 * replies' "hierarchy really nice"): no box, a small mark in its state's colour, the title, and its time or state (`sub`
 * in its place) muted under it.
 */
function Chip({ item, onOpenChat, plain, sub }: { item: Item; onOpenChat?: (agent: string, chat: string) => void; plain?: boolean; sub?: string }) {
  const { lang, t } = useT()
  const a = byId[item.agent]
  const tone = item.kind === 'due' && item.late ? 'late' : item.kind
  const at = item.at ? new Date(item.at).toLocaleTimeString(localeOf(lang), { hour: 'numeric', minute: '2-digit' }) : ''
  const time = item.kind === 'scheduled' ? at : '' // a chip shows a set time only
  const state = {
    done: at ? t(`Finished ${at}`, `Xong lúc ${at}`) : t('Finished', 'Đã xong'),
    scheduled: t(`Set for ${at}`, `Hẹn lúc ${at}`),
    late: t('Late', 'Quá hạn'),
    due: t('Due', 'Đến hạn'),
  }[tone]
  const body = plain ? (
    <>
      <span aria-hidden="true" className={cx('mt-1.5 size-2 shrink-0 rounded-full', TONE[tone].mark)} />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words text-primary">{item.title}</span>
        <span className="block text-xs text-tertiary">{sub ?? state}</span>
      </span>
    </>
  ) : (
    <>
      {a ? <Mark agent={a} className="size-4 shrink-0" /> : null}
      {item.kind === "done" && <Check aria-hidden="true" className="size-3 shrink-0" />}
      {item.kind === 'scheduled' && <Clock aria-hidden="true" className="size-3 shrink-0" />}
      <span className="line-clamp-2 min-w-0 text-left break-words">
        {time && <span className="font-semibold">{time} · </span>}
        {item.title}
      </span>
    </>
  )
  const cls = plain
    ? 'flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm outline-focus-ring focus-visible:outline-2'
    : cx('flex w-full items-start gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium ring-1 outline-focus-ring ring-inset focus-visible:outline-2', TONE[tone].chip)
  const hover = plain ? 'hover:bg-primary_hover' : 'hover:brightness-95'
  const who = `${a?.name ?? item.agent}: ${state}, ${item.title}`
  if (item.kind === 'due' && item.url)
    return (
      <a href={item.url} target="_blank" rel="noreferrer" title={who} className={cx(cls, hover)}>
        {body}
      </a>
    )
  if (item.chat && onOpenChat)
    return (
      <button type="button" title={t(`${who}. Click to open its chat.`, `${who}. Nhấn để mở đoạn chat.`)} onClick={() => onOpenChat(item.agent, item.chat ?? '')} className={cx(cls, 'cursor-pointer', hover)}>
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
  const { lang, t } = useT()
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
        if (!r.ok) throw new Error(j.error ?? (readLang() === 'vi' ? 'Không đọc được Asana.' : 'Could not read Asana.'))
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
    <section aria-label={t('Team calendar', 'Lịch đội ngũ')} className={cx('@container flex min-w-0 flex-col gap-4', className)}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-56 flex-1">
          <h2 className="text-lg font-semibold text-primary">{range(week, lang)}</h2>
          <p className="text-sm text-tertiary">
            {agent
              ? t('What is due on their list, set for a time, and what they finished', 'Những việc đến hạn, đã hẹn giờ và đã làm xong')
              : t("What is due on each agent's list, set for a time, and what they finished", 'Những việc đến hạn, đã hẹn giờ và đã hoàn thành của từng agent')}
          </p>
        </div>
        <button type="button" onClick={() => setStart(weekOf(today)[0])} className={BUTTON}>
          {t('Today', 'Hôm nay')}
        </button>
        <div className="flex gap-1">
          <button type="button" aria-label={t('Last week', 'Tuần trước')} onClick={() => setStart(addDays(start, -7))} className={cx(BUTTON, 'w-9 px-0')}>
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <button type="button" aria-label={t('Next week', 'Tuần sau')} onClick={() => setStart(addDays(start, 7))} className={cx(BUTTON, 'w-9 px-0')}>
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </div>
        <button type="button" onClick={() => setN(n + 1)} className={BUTTON}>
          {t('Refresh', 'Làm mới')}
        </button>
      </div>
      {/* one agent or everyone, as the Advice Team's "Only Laura" */}
      {!agent && (
      <div role="group" aria-label={t('Whose', 'Của ai')} className="flex flex-wrap gap-1.5">
        {[{ id: '', name: t('Everyone', 'Tất cả') }, ...AGENTS.filter((a) => someone.has(a.id))].map((a) => (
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
      <div className={cx('flex min-w-0 flex-col gap-4', !agent && '@min-[64rem]:flex-row')}>
        {agent ? (
          // an agent's own week reads as the chat replies do: a bold heading a day, a plain row a thing, a day with nothing one muted line
          <ol className="flex min-w-0 flex-1 flex-col gap-4">
            {week.map((day) => {
              const list = mine(days[day])
              const name = (
                <>
                  <span>{label(day, { weekday: 'long', month: 'short', day: 'numeric' }, lang)}</span>
                  {day === today && <span className="rounded-full bg-brand-solid px-2 py-0.5 text-xs font-semibold text-primary_on-brand">{t('Today', 'Hôm nay')}</span>}
                </>
              )
              return (
                <li key={day} className="min-w-0">
                  {list.length ? (
                    <>
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">{name}</h3>
                      <ul className="mt-1 flex flex-col">
                        {list.map((i) => (
                          <li key={i.key}>
                            <Chip item={i} plain onOpenChat={onOpenChat} />
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="flex flex-wrap items-center gap-x-2 text-sm text-tertiary">
                      {name}
                      <span aria-hidden="true">·</span>
                      <span>{t('Nothing', 'Không có việc')}</span>
                    </p>
                  )}
                </li>
              )
            })}
          </ol>
        ) : (
        <div className="min-w-0 flex-1 rounded-xl ring-1 ring-secondary">
          <ol className="grid grid-cols-1 divide-y divide-secondary @min-[46rem]:grid-cols-7 @min-[46rem]:divide-x @min-[46rem]:divide-y-0">
            {week.map((day) => (
              <li key={day} aria-label={label(day, { weekday: 'long', month: 'long', day: 'numeric' }, lang)} className={cx('flex min-w-0 flex-col @min-[46rem]:min-h-64', day === today && 'bg-primary_hover')}>
                <p className="flex items-center justify-between border-b border-secondary px-2 py-2 text-xs font-medium text-tertiary">
                  {label(day, { weekday: 'short' }, lang)}
                  <span className={cx('flex size-7 items-center justify-center rounded-full text-sm font-semibold', day === today ? 'bg-brand-solid text-primary_on-brand' : 'text-primary')}>
                    {Number(day.slice(8))}
                  </span>
                </p>
                {!mine(days[day]).length && <p className="px-2 py-1.5 text-xs text-quaternary @min-[46rem]:hidden">{t('Nothing', 'Không có việc')}</p>}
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
        )}
        <aside aria-label={t('Not dated yet', 'Chưa có hạn')} className={cx('flex w-full shrink-0 flex-col', agent ? 'gap-1' : 'gap-2 @min-[64rem]:w-60')}>
          <h3 className="text-sm font-semibold text-primary">
            {t('Not dated yet', 'Chưa có hạn')} <span className="font-normal text-tertiary">· {mine(undated).length}</span>
          </h3>
          {groups && !mine(undated).length && <p className="text-sm text-tertiary">{t('Every task has a date.', 'Mọi việc đều đã có ngày.')}</p>}
          <ul className={cx('flex flex-col', !agent && 'gap-1')}>
            {mine(undated).map((i) => (
              <li key={i.key}>
                <Chip item={i} plain={!!agent} sub={agent ? t('No due date', 'Chưa có hạn') : undefined} />
              </li>
            ))}
          </ul>
        </aside>
      </div>
      {!groups && !error && <p className="text-sm text-tertiary">{t('Reading Asana…', 'Đang đọc Asana…')}</p>}
    </section>
  )
}
