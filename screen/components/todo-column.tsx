'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, CheckDone01, RefreshCw01, XClose } from '@untitledui/icons'
import { Mark } from '@/components/agent-orbit'
import type { Proposal as ChatProposal } from '@/components/draft-card'
import type { FixProposal } from '@/components/fix-card'
import type { PushProposal } from '@/components/push-card'
import type { StepProposal } from '@/components/step-card'
import { AGENTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { ago } from '@/lib/use-library'

/** A line of his to-do (lib/todo.mjs); `proposal`: a card waiting for his Run or Send, shown under its line on /todo. */
export type Item = { key: string; agent: string; name: string; chat: string; at: string; text: string; focus: string; ask?: string; project?: string; proposal?: FixProposal | ChatProposal | PushProposal | StepProposal }
/** A line he ticked done lately (lib/todo.mjs myDone); `note` "Already done …" on one that went with no tick. */
type Done = { key: string; agent: string; name: string; at: string; text: string; note?: string }
/** Sophia's order (lib/priorities.mjs): groups of lines that are one job, the first thing to do first. */
export type Order = { groups: { keys: string[]; title: string; why: string }[]; at: string | null; working: boolean; error: string }
/** Where Refresh stands (lib/already.mjs). */
type Refresh = { working: boolean; error: string; at: string | null; folded: number }
/** A code change that started on its own, with its job's status and PR (lib/todo.mjs myAuto). */
// `agent` who made it, `home` whose chat it ran in, which a tap opens
export type Auto = { key: string; agent: string; name: string; chat: string; home: string; at: string; text: string; status: 'working' | 'done' | 'stopped'; pr: string; live: boolean }
/** One that ran on its own as a line that opens its chat. */
export const autoItem = (a: Auto): Item => ({ key: a.key, agent: a.home || a.agent, name: a.name, chat: a.chat, at: a.at, text: a.text, focus: '' })

const AUTO_PILL = {
  working: 'bg-utility-blue-50 text-utility-blue-700 ring-utility-blue-200',
  done: 'bg-secondary text-tertiary ring-secondary',
  stopped: 'bg-utility-red-50 text-utility-red-700 ring-utility-red-200',
} as const

/** Where one that ran on its own stands, as a pill (Working, PR open, Pushed live, Done, Stopped), and its PR. */
export function AutoStatus({ a }: { a: Auto }) {
  const label = a.status === 'working' ? 'Working' : a.status === 'stopped' ? 'Stopped' : a.live ? 'Pushed live' : a.pr ? 'PR open' : 'Done'
  return (
    <span className="mt-1 flex flex-wrap items-center gap-2">
      <span className={cx('rounded-full px-1.5 py-px text-[11px] font-semibold whitespace-nowrap ring-1 ring-inset', AUTO_PILL[a.status])}>{label}</span>
      {a.pr && (
        <a href={a.pr} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-secondary underline underline-offset-2 hover:text-brand-secondary_hover">
          PR #{a.pr.split('/').pop()}
        </a>
      )}
    </span>
  )
}

/** The line, with the part he acts on highlighted (lib/todo.mjs `focus`, the end of the line). */
export function Line({ i }: { i: Item }) {
  const at = i.focus ? i.text.lastIndexOf(i.focus) : -1
  return (
    <span className="block text-sm text-tertiary">
      {at < 0 ? i.text : i.text.slice(0, at)}
      {at >= 0 && (
        <mark className="rounded bg-[#f5b83d]/15 px-1 py-0.5 font-medium text-primary box-decoration-clone">{i.focus}</mark>
      )}
    </span>
  )
}

const CHIP = 'flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-semibold outline-focus-ring focus-visible:outline-2'

/**
 * His to-do as both My to-do lists read it (this column and app/todo): every 30 seconds, and every 3 while Sophia
 * refreshes it. `refresh`, his tap on Refresh, has her fold what the Team channel shows is already done into Done.
 */
export function useTodo() {
  const [items, setItems] = useState<Item[] | null>(null)
  const [done, setDone] = useState<Done[]>([])
  const [auto, setAuto] = useState<Auto[]>([])
  const [order, setOrder] = useState<Order | null>(null)
  const [check, setCheck] = useState<Refresh | null>(null)
  const [error, setError] = useState('')
  const tap = useRef<() => void>(() => {})
  useEffect(() => {
    let poll: ReturnType<typeof setTimeout> | undefined
    const load = (refresh = false) =>
      fetch(`/api/todo?order=1${refresh ? '&refresh=1' : ''}`)
        .then((r) =>
          r.json().then((j) => {
            if (!r.ok) return setError(j.error ?? 'Could not load the to-do.')
            setItems(j.items)
            setDone(j.done ?? [])
            setAuto(j.auto ?? [])
            setOrder(j.priorities ?? null)
            setCheck(j.refresh ?? null)
            setError('')
            clearTimeout(poll)
            if (j.refresh?.working) poll = setTimeout(() => load(), 3000)
          }),
        )
        .catch(() => setError('Could not reach the server.'))
    tap.current = () => void load(true)
    load()
    const t = setInterval(() => load(), 30_000)
    return () => (clearInterval(t), clearTimeout(poll))
  }, [])
  return { items, setItems, done, setDone, auto, order, check, error, setError, refresh: () => tap.current() }
}

/** Refresh, and under it what came of his last tap: Sophia checking, how many went to Done, or why she could not. */
export function RefreshButton({ check, onTap }: { check: Refresh | null; onTap: () => void }) {
  // when her last check had ended as he tapped: a newer one is the answer to his tap (no clocks compared)
  const [before, setBefore] = useState<string | null | undefined>(undefined)
  const working = !!check?.working
  return (
    <>
      <button
        type="button"
        disabled={working}
        onClick={() => (setBefore(check?.at ?? null), onTap())}
        title="Sophia checks the Team channel and moves what is already done to Done"
        className="ml-auto flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-50"
      >
        <RefreshCw01 aria-hidden="true" className={cx('size-3.5', working && 'motion-safe:animate-spin')} />
        Refresh
      </button>
      {before !== undefined && check && (working || check.at !== before) && (
        <p role="status" className={cx('basis-full text-xs', check.error && !working ? 'text-error-primary' : 'text-tertiary')}>
          {working
            ? 'Sophia is checking the Team channel for what is already done…'
            : check.error || (check.folded ? `${check.folded} already done, moved to Done.` : 'Nothing here is already done.')}
        </p>
      )}
    </>
  )
}

/** The lines he ticked done, or that went as already done with their note, folded at the bottom. */
export function DoneFold({ list, className }: { list: Done[]; className?: string }) {
  if (!list.length) return null
  return (
    <details className={cx('mt-3 border-t border-secondary pt-2', className)}>
      <summary className="cursor-pointer rounded px-2 py-1.5 text-xs font-semibold text-tertiary outline-focus-ring hover:text-secondary focus-visible:outline-2">
        Done <span className="font-normal">· {list.length}</span>
      </summary>
      <ul className="flex flex-col gap-0.5 opacity-60">
        {list.map((d) => {
          const a = AGENTS.find((x) => x.id === d.agent)
          return (
            <li key={d.key} className="flex items-start gap-2.5 px-2 py-1.5">
              {a && <Mark agent={a} className="mt-0.5 size-5 shrink-0" />}
              <span className="min-w-0 flex-1 text-xs text-tertiary">
                <span className="font-semibold text-secondary">{d.name}</span> · {ago(d.at)}
                <span className="block text-sm">{d.text}</span>
                {d.note && <span className="mt-0.5 block font-medium text-secondary">{d.note}</span>}
              </span>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

/**
 * My to-do down the AI page's left side (AnhTuan's Loom "Sticky To Do List and Portal Fix", 2026-10-29): the lines of
 * /todo (lib/todo.mjs) in Sophia's order, each with its agent's face, staying put while he opens one agent after
 * another. A chip per agent shows only theirs; what he ticked done is folded at the bottom. A line opens its agent with
 * the chat it came from, or asks Emma about hers (`onOpen`); `current` is the chat open on the right. `width`: what he
 * dragged it to with an agent or room open (agent-orbit.tsx), else its own.
 */
export function TodoColumn({ current, width, onOpen, onPutAway }: { current: string; width: number | null; onOpen: (i: Item) => void; onPutAway: () => void }) {
  const { items, setItems, done, setDone, auto, order, check, error, setError, refresh } = useTodo()
  const [who, setWho] = useState('all')

  /** His tick or cross, as on /todo (lib/dismissed.mjs): either puts it away on every list, and a ticked one goes to Done. */
  const putAway = async (i: Item, ticked: boolean) => {
    const r = await fetch('/api/todo/dismiss', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: i.key, text: i.text, done: ticked }),
    }).catch(() => null)
    if (!r?.ok) return setError('Could not take it off the list. Try again.')
    setItems((cur) => cur?.filter((x) => x.key !== i.key) ?? cur)
    if (ticked) setDone((d) => [{ key: i.key, agent: i.agent, name: i.name, at: new Date().toISOString(), text: i.text }, ...d])
    onPutAway()
  }

  // Sophia's order (lib/priorities.mjs): her steps' lines one after another, first step first; lines that came after her
  // order stay below, newest first.
  const rank = new Map((order?.groups ?? []).flatMap((g) => g.keys).map((k, n) => [k, n]))
  const ordered = [...(items ?? [])].sort((a, b) => (rank.get(a.key) ?? rank.size) - (rank.get(b.key) ?? rank.size))
  const shown = who === 'all' ? ordered : ordered.filter((i) => i.agent === who)
  const doneShown = who === 'all' ? done : done.filter((d) => d.agent === who)
  const autoShown = who === 'all' ? auto : auto.filter((a) => a.agent === who)
  const whoName = AGENTS.find((a) => a.id === who)?.name
  return (
    <aside aria-label="My to-do" style={width ? { width } : undefined} className="flex min-h-0 w-72 shrink-0 flex-col border-r border-secondary xl:w-80">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 pt-4 pb-2">
        <CheckDone01 aria-hidden="true" className="size-5 text-fg-quaternary" />
        <h2 className="text-md font-semibold text-primary">My to-do</h2>
        {items && <span className="text-sm text-tertiary">{items.length}</span>}
        <RefreshButton check={check} onTap={refresh} />
      </div>
      <div role="tablist" aria-label="Whose lines" className="flex shrink-0 flex-wrap gap-1 border-b border-secondary px-3 pb-3">
        {[{ id: 'all', label: 'All', n: items?.length ?? 0 }, ...AGENTS.map((a) => ({ id: a.id, label: a.name, n: (items ?? []).filter((i) => i.agent === a.id).length, agent: a }))].map(
          (t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={who === t.id}
              onClick={() => setWho(t.id)}
              className={cx(CHIP, who === t.id ? 'bg-secondary text-primary' : 'text-tertiary hover:bg-primary_hover hover:text-secondary')}
            >
              {'agent' in t && t.agent && <Mark agent={t.agent} className="size-4" />}
              {t.label}
              <span className="font-normal text-tertiary">{t.n}</span>
            </button>
          ),
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
        {error && <p className="px-2 pb-2 text-sm text-error-primary">{error}</p>}
        {!items && !error && <p className="px-2 text-sm text-tertiary">Loading…</p>}
        {/* two groups (AnhTuan's Loom, 2026-11-02): what waits for his Run, Push live or Send, and what ran on its own */}
        {items && (
          <h3 className="px-2 pb-1 text-xs font-semibold text-tertiary">
            Needs you <span className="font-normal">· {shown.length}</span>
          </h3>
        )}
        {who === 'all' && order?.working && (
          <p role="status" className="px-2 pb-2 text-xs text-tertiary">
            Sophia is putting these in order…
          </p>
        )}
        {items && shown.length === 0 && (
          <p className="px-2 text-sm text-tertiary">{whoName ? `Nothing from ${whoName} for you.` : 'Nobody on the AI team is waiting on you.'}</p>
        )}
        <ul className="flex flex-col gap-0.5">
          {shown.map((i) => {
            const a = AGENTS.find((x) => x.id === i.agent)
            const here = !!i.chat && i.chat === current
            return (
              <li key={i.key} className="group relative">
                <button
                  type="button"
                  onClick={() => onOpen(i)}
                  aria-current={here ? 'true' : undefined}
                  className={cx(
                    'flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-2 py-2 text-left outline-focus-ring hover:bg-primary_hover focus-visible:outline-2',
                    here && 'bg-primary_hover',
                  )}
                >
                  {a && <Mark agent={a} className="mt-0.5 size-7 shrink-0" />}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2 pr-14">
                      <span className="text-sm font-semibold text-primary">{i.name}</span>
                      {i.at && <span className="text-xs text-tertiary">{ago(i.at)}</span>}
                    </span>
                    <Line i={i} />
                  </span>
                </button>
                <span className="absolute top-1.5 right-1 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                  {(
                    [
                      ['Done', Check, 'hover:text-fg-success-primary'],
                      ['Remove', XClose, 'hover:text-error-primary'],
                    ] as const
                  ).map(([label, Icon, hover]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => putAway(i, label === 'Done')}
                      aria-label={`${label}: ${i.text.slice(0, 80)}`}
                      title={label === 'Done' ? 'Done' : 'Remove from the list'}
                      className={cx('flex size-7 cursor-pointer items-center justify-center rounded-md text-tertiary outline-focus-ring hover:bg-white/8 focus-visible:outline-2', hover)}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </button>
                  ))}
                </span>
              </li>
            )
          })}
        </ul>
        {autoShown.length > 0 && (
          <>
            <h3 className="mt-3 border-t border-secondary px-2 pt-3 pb-1 text-xs font-semibold text-tertiary">
              Done on its own <span className="font-normal">· {autoShown.length}</span>
            </h3>
            <ul className="flex flex-col gap-0.5">
              {autoShown.map((x) => {
                const a = AGENTS.find((y) => y.id === x.agent)
                return (
                  <li key={x.key} className={cx('flex items-start gap-2.5 rounded-lg px-2 py-2 hover:bg-primary_hover', x.chat === current && 'bg-primary_hover')}>
                    {a && <Mark agent={a} className="mt-0.5 size-7 shrink-0" />}
                    <span className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpen(autoItem(x))}
                        aria-current={x.chat === current ? 'true' : undefined}
                        className="block w-full cursor-pointer rounded text-left outline-focus-ring focus-visible:outline-2"
                      >
                        <span className="flex items-baseline gap-2">
                          <span className="text-sm font-semibold text-primary">{x.name}</span>
                          <span className="text-xs text-tertiary">{ago(x.at)}</span>
                        </span>
                        <span className="block text-sm text-tertiary">{x.text}</span>
                      </button>
                      <AutoStatus a={x} />
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        )}
        <DoneFold list={doneShown} />
      </div>
    </aside>
  )
}
