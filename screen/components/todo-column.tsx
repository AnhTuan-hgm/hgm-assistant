'use client'

import { useEffect, useRef, useState } from 'react'
import { RefreshCw01 } from '@untitledui/icons'
import { Mark } from '@/components/agent-orbit'
import type { Proposal as ChatProposal } from '@/components/draft-card'
import type { FixProposal } from '@/components/fix-card'
import type { PushProposal } from '@/components/push-card'
import type { StepProposal } from '@/components/step-card'
import { AGENTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { agoText, holdText, readLang, useT } from '@/lib/i18n'

/**
 * A line of his to-do (lib/todo.mjs); `proposal`: a card waiting for his Run or Send, shown under its line on /todo;
 * `holds`: why that card goes first, as it holds its agent's own work.
 */
export type Item = { key: string; agent: string; name: string; chat: string; at: string; text: string; focus: string; ask?: string; project?: string; holds?: string; proposal?: FixProposal | ChatProposal | PushProposal | StepProposal }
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
  const { t } = useT()
  const label =
    a.status === 'working'
      ? t('Working', 'Đang xử lý')
      : a.status === 'stopped'
        ? t('Stopped', 'Đã dừng')
        : a.live
          ? t('Pushed live', 'Đã push live')
          : a.pr
            ? t('PR open', 'Đang mở PR')
            : t('Done', 'Xong')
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

/**
 * Under a card that holds its agent's own work, first on Needs you here and on the AI page (lib/todo.mjs `holds`): "Lucas
 * takes no new work until you tap or × this, since 10:00 AM", in the waits' yellow (components/needs-you.tsx waitCell).
 */
export function HoldLine({ text, className }: { text?: string; className?: string }) {
  const lang = useT().lang
  if (!text) return null
  return <span className={cx('block text-xs font-medium text-utility-yellow-700', className)}>{holdText(text, lang)}</span>
}

/**
 * His to-do as My to-do (app/todo) reads it: every 30 seconds, and every 3 while Sophia refreshes it. `refresh`, his tap
 * on Refresh, has her fold what the Team channel shows is already done into Done. The column of it on the AI page went on
 * 2026-11-06 (AnhTuan's Loom "Adjust To Do Layout and Move Work"): the open agent's work sits there now.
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
    const vi = readLang() === 'vi'
    const load = (refresh = false) =>
      fetch(`/api/todo?order=1${refresh ? '&refresh=1' : ''}`)
        .then((r) =>
          r.json().then((j) => {
            if (!r.ok) return setError(j.error ?? (vi ? 'Không tải được danh sách việc.' : 'Could not load the to-do.'))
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
        .catch(() => setError(vi ? 'Không kết nối được máy chủ.' : 'Could not reach the server.'))
    tap.current = () => void load(true)
    load()
    const t = setInterval(() => load(), 30_000)
    return () => (clearInterval(t), clearTimeout(poll))
  }, [])
  return { items, setItems, done, setDone, auto, order, check, error, setError, refresh: () => tap.current() }
}

/** Refresh, and under it what came of his last tap: Sophia checking, how many went to Done, or why she could not. */
export function RefreshButton({ check, onTap }: { check: Refresh | null; onTap: () => void }) {
  const { lang, t } = useT()
  // when her last check had ended as he tapped: a newer one is the answer to his tap (no clocks compared)
  const [before, setBefore] = useState<string | null | undefined>(undefined)
  const working = !!check?.working
  return (
    <>
      <button
        type="button"
        disabled={working}
        onClick={() => (setBefore(check?.at ?? null), onTap())}
        title={t('Sophia checks the Team channel and moves what is already done to Done', 'Sophia kiểm tra Kênh team và chuyển các mục đã xong vào Hoàn thành')}
        className="ml-auto flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-50"
      >
        <RefreshCw01 aria-hidden="true" className={cx('size-3.5', working && 'motion-safe:animate-spin')} />
        {t('Refresh', 'Làm mới')}
      </button>
      {before !== undefined && check && (working || check.at !== before) && (
        <p role="status" className={cx('basis-full text-xs', check.error && !working ? 'text-error-primary' : 'text-tertiary')}>
          {working
            ? t('Sophia is checking the Team channel for what is already done…', 'Sophia đang kiểm tra Kênh team xem mục nào đã xong…')
            : check.error ||
              (check.folded
                ? lang === 'vi'
                  ? `${check.folded} mục đã xong, đã chuyển vào Hoàn thành.`
                  : `${check.folded} already done, moved to Done.`
                : t('Nothing here is already done.', 'Chưa có mục nào xong thêm.'))}
        </p>
      )}
    </>
  )
}

/** The lines he ticked done, or that went as already done with their note, folded at the bottom. */
export function DoneFold({ list, className }: { list: Done[]; className?: string }) {
  const { lang, t } = useT()
  if (!list.length) return null
  return (
    <details className={cx('mt-3 border-t border-secondary pt-2', className)}>
      <summary className="cursor-pointer rounded px-2 py-1.5 text-xs font-semibold text-tertiary outline-focus-ring hover:text-secondary focus-visible:outline-2">
        {t('Done', 'Đã xong')} <span className="font-normal">· {list.length}</span>
      </summary>
      <ul className="flex flex-col gap-0.5 opacity-60">
        {list.map((d) => {
          const a = AGENTS.find((x) => x.id === d.agent)
          return (
            <li key={d.key} className="flex items-start gap-2.5 px-2 py-1.5">
              {a && <Mark agent={a} className="mt-0.5 size-5 shrink-0" />}
              <span className="min-w-0 flex-1 text-xs text-tertiary">
                <span className="font-semibold text-secondary">{d.name}</span> · {agoText(d.at, lang)}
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
