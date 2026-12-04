'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AGENTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { retryFace } from '@/lib/face.mjs'
import { needsYou, needsYouList } from '@/lib/needs-you.mjs'
import { DraftShot } from '@/components/draft-card'
import { HoldLine, type Item } from '@/components/todo-column'
import { agentRole, agoText, needsYouGroupLabel, readLang, useT, type Lang } from '@/lib/i18n'

// An item of /api/todo (lib/todo.mjs); `proposal` is the card waiting for his tap, whatever its kind; `holds` why it is
// first: it holds its agent's own work.
type Proposal = { id: string; kind?: string; text?: string; space?: string; image?: string; refused?: string }
type Ask = { key: string; agent: string; name: string; chat: string; at: string; text: string; ask?: string; holds?: string; proposal?: Proposal; kind: string; group: string }
type Row = { agent: string; name: string; at: string; asks: Ask[] }
type Send = { label: string; sendable: boolean; pending?: boolean; missing?: boolean }

const FADE_MS = 450
const TAG: Record<string, [string, string, string]> = {
  push: ['Push live', 'Push live', 'bg-utility-green-50 text-utility-green-700 ring-utility-green-200'],
  send: ['Send', 'Gửi', 'bg-utility-brand-50 text-utility-brand-700 ring-utility-brand-200'],
  run: ['Run', 'Chạy', 'bg-secondary text-secondary ring-secondary'],
  agree: ['Agree', 'Đồng ý', 'bg-secondary text-secondary ring-secondary'],
  question: ['Question', 'Câu hỏi', 'bg-utility-yellow-50 text-utility-yellow-700 ring-utility-yellow-200'],
}
// the button of each ask and the API it calls: the same one its card calls (components/*-card.tsx), with the same checks
const ACTION: Record<string, { label: string; labelVi: string; busy: string; busyVi: string; url: string }> = {
  push: { label: 'Push live', labelVi: 'Push live', busy: 'Pushing…', busyVi: 'Đang đẩy…', url: '/api/push-live' },
  send: { label: 'Send', labelVi: 'Gửi', busy: 'Sending…', busyVi: 'Đang gửi…', url: '/api/chat-send' },
  run: { label: 'Run', labelVi: 'Chạy', busy: 'Starting…', busyVi: 'Đang chạy…', url: '/api/fix-run' },
  agree: { label: 'Agree', labelVi: 'Đồng ý', busy: 'Running…', busyVi: 'Đang chạy…', url: '/api/run-command' },
}

const btn =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 @max-[40rem]:h-11'
// the right column's list (Notice): 32px, as a card's action there (components/agent-page.tsx cardAction)
const smallBtn =
  'inline-flex h-8 cursor-pointer items-center justify-center rounded-lg px-3 text-xs font-semibold whitespace-nowrap outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
const primary = 'bg-brand-solid text-primary_on-brand shadow-xs hover:bg-brand-solid_hover'
const quiet = 'text-secondary shadow-xs ring-1 ring-primary ring-inset hover:bg-primary_hover hover:text-primary'
// one grid for the header, rows and sub-rows; under 40rem of its own width every row stacks (container query)
// the wait column fits "Waiting 23h" (81px at 14px semibold)
const COLS = '@[40rem]:grid-cols-[1.75rem_11rem_minmax(0,1fr)_5.5rem_auto]'

/** The agent's face and name. */
function Who({ id, name }: { id: string; name: string }) {
  const lang = useLangForWho()
  const rawRole = AGENTS.find((a) => a.id === id)?.role
  const role = rawRole ? agentRole(id, rawRole, lang) : ''
  return (
    <span className="flex min-w-0 items-center gap-3">
      <img src={`/agents/${id}.webp`} alt="" onError={retryFace} className="size-9 shrink-0 rounded-full bg-secondary object-cover ring-1 ring-secondary" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-primary">{name}</span>
        {role && <span className="block truncate text-xs text-tertiary">{role}</span>}
      </span>
    </span>
  )
}
const useLangForWho = () => useT().lang

/**
 * One ask's button, or its reason for having none. It calls the API its card calls with the card's own body, so the server
 * makes the same checks: a refused tap (a booking or money flow, a draft, a refused step) stays on the row and says why.
 * A question's button opens its chat. `done` fires when the server took it. `small`: in a row of the right column's list,
 * its parts placed in that row's grid (Notice); `cut`: a Send whose draft is not all on screen, so Send stays off.
 */
function Action({ ask, send, onOpen, onDone, small, cut }: { ask: Ask; send: Send | null; onOpen: (i: Item) => void; onDone: (key: string) => void; small?: boolean; cut?: boolean }) {
  const { lang, t } = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const p = ask.proposal
  const act = ACTION[ask.kind]
  const look = cx(small ? smallBtn : btn, primary, small && 'col-start-3 row-span-2 row-start-1 self-center')
  const note = small && 'col-span-2 col-start-2' // under the row's words, the width of them and the button
  if (!act) return <button type="button" onClick={() => onOpen(ask as unknown as Item)} className={look}>{t('Open chat', 'Mở chat')}</button>
  const go = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur() // holding Space to talk must not press it again
    const vi = readLang() === 'vi'
    setBusy(true)
    setError('')
    const body = { chat: ask.chat, proposal: p?.id, ...(ask.kind === 'send' && { text: p?.text }) }
    const url = p?.kind === 'step' ? '/api/run-step' : act.url
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      // as each card reads its answer: a step or command ran when it says `ran`; fix-run also answers `ran` when it only
      // waits for the chat's reply to end; Push live and Send are done when the server says ok
      const took = ask.kind === 'agree' || p?.kind === 'step' ? j.ran : r.ok || j.ran
      if (took) return onDone(ask.key)
      setError(j.error ?? (vi ? 'Chưa xong.' : 'Not done.'))
    } catch {
      setError(vi ? 'Không kết nối được máy chủ. Chưa xong.' : 'Could not reach the server. Not done.')
    }
    setBusy(false)
  }
  return (
    <span className={small ? 'contents' : 'flex min-w-0 flex-col items-end gap-1 @max-[40rem]:items-start'}>
      {p?.refused ? (
        <span className={cx('text-sm text-fg-warning-primary', note)}>{p.refused}</span>
      ) : (
        <button
          type="button"
          onClick={go}
          disabled={busy || (ask.kind === 'send' && (!send?.sendable || cut))}
          title={ask.kind === 'send' && cut ? t('Show all of the draft first', 'Xem hết bản nháp trước') : undefined}
          className={look}
        >
          {busy ? (lang === 'vi' ? act.busyVi : act.busy) : (lang === 'vi' ? act.labelVi : act.label)}
        </button>
      )}
      {ask.kind === 'send' && send && !send.sendable && (
        <span className={cx('text-xs text-tertiary', note)}>{t("Can't confirm who this goes to, so Send is off.", 'Không xác minh được người nhận nên nút Gửi đã tắt.')}</span>
      )}
      {error && (
        <span role="alert" className={cx('text-sm text-error-primary', note || '@[40rem]:text-right')}>
          {error}
        </span>
      )}
    </span>
  )
}

/**
 * One ask as a row of the right column's list (AnhTuan's Loom of 2026-11-27: "for notification ... so less"), as the tab
 * row's bell lists its news: the agent's face, their name and the ask in at most two lines, its wait, its one button. A
 * Send's draft is in those two lines; while any of it is cut off, Show all opens it and Send stays off, so he sends only
 * what he has read, as the table shows the draft whole.
 */
function Notice({ ask, send, now, fade, onOpen, onDone }: { ask: Ask; send: Send | null; now: number; fade: string; onOpen: (i: Item) => void; onDone: (key: string) => void }) {
  const { lang, t } = useT()
  const words = useRef<HTMLParagraphElement>(null)
  const [whole, setWhole] = useState(false)
  const [cut, setCut] = useState(true) // until measured, as if cut: Send stays off
  const draft = ask.kind === 'send' ? (ask.proposal?.text ?? '') : null
  // measured before the row paints, and again when its width changes or the page's font arrives
  useLayoutEffect(() => {
    const el = words.current
    if (!el || draft === null) return
    const check = () => setCut(el.scrollHeight > el.clientHeight + 1)
    check()
    const o = new ResizeObserver(check)
    o.observe(el)
    void document.fonts?.ready.then(check)
    return () => o.disconnect()
  }, [draft, send?.label, whole, lang])
  return (
    <li className={cx('grid grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-0.5 py-3', fade)}>
      <img src={`/agents/${ask.agent}.webp`} alt="" onError={retryFace} className="row-span-2 mt-0.5 size-8 rounded-full bg-secondary object-cover" />
      <p ref={words} title={draft === null ? ask.text : undefined} className={cx('col-start-2 row-start-1 text-sm break-words text-secondary', !whole && 'line-clamp-2')}>
        <span className="font-semibold text-primary">{ask.name}</span>{' '}
        {draft === null ? (
          ask.text
        ) : (
          <>
            {t('To', 'Gửi tới')} {(send?.missing ? t('unknown', 'không rõ') : send?.pending || !send ? t('checking…', 'đang kiểm tra…') : send.label)}: <span className="whitespace-pre-wrap">{draft}</span>
          </>
        )}
      </p>
      <span className="col-start-2 row-start-2 flex items-center gap-2">
        {waitCell(ask.at, now, 'text-xs', lang)}
        {draft !== null && (cut || whole) && (
          <button
            type="button"
            aria-expanded={whole}
            onClick={() => setWhole(!whole)}
            className="cursor-pointer rounded text-xs font-semibold text-secondary underline underline-offset-2 outline-focus-ring hover:text-primary focus-visible:outline-2"
          >
            {whole ? t('Show less', 'Thu gọn') : t('Show all', 'Xem hết')}
          </button>
        )}
      </span>
      {draft !== null && <DraftShot image={ask.proposal?.image} className="col-start-2 mt-1" />}
      <HoldLine text={ask.holds} className="col-span-2 col-start-2 mt-0.5" />
      <Action ask={ask} send={send} onOpen={onOpen} onDone={onDone} small cut={draft !== null && cut} />
    </li>
  )
}

/** The ask's own line: its tag, its words, and for a Send the whole draft and the space it goes to, so he sends what he sees. */
function AskText({ ask, send }: { ask: Ask; send: Send | null }) {
  const { lang, t } = useT()
  const [label, labelVi, style] = TAG[ask.kind]
  return (
    <span className="min-w-0 text-sm text-secondary">
      <span className={cx('mr-2 inline-block rounded-full px-2 py-px text-xs font-semibold ring-1 ring-inset', style)}>{lang === 'vi' ? labelVi : label}</span>
      {ask.kind === 'send' ? (
        <>
          <span className="font-semibold text-primary">
            {t('To', 'Gửi tới')} {(send?.missing ? t('unknown', 'không rõ') : send?.pending || !send ? t('checking…', 'đang kiểm tra…') : send.label)}
          </span>
          <span className="mt-1.5 block rounded-lg bg-primary px-3 py-2 text-sm break-words whitespace-pre-wrap text-secondary ring-1 ring-secondary ring-inset">{ask.proposal?.text}</span>
          <DraftShot image={ask.proposal?.image} className="mt-1.5" />
        </>
      ) : (
        <span className="line-clamp-2 break-words">{ask.text}</span>
      )}
      <HoldLine text={ask.holds} className="mt-1" />
    </span>
  )
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" className={cx('motion-safe:transition-transform motion-safe:duration-200', open && 'rotate-90')}>
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// a wait over an hour says so in words, "Waiting 2h" or "Waiting 3d", not by colour alone (designs/hub/needs-you-table.html,
// #216), in utility yellow, not the shared warning colour: yellow-300 on the screen's dark rows (7.40:1 or more), and
// yellow-700 in light, darkened in app/globals.css for the grey rows (4.54:1 there, 5.35:1 on white, where the warning
// colour, yellow-600, is 2.93:1); an agent's Summary says how long each of their cards has waited with it too (agent-page.tsx)
export const waitCell = (at: string, now: number, size = 'text-sm', lang: Lang = 'en') => {
  const h = Math.floor((now - Date.parse(at)) / 3600_000)
  if (h < 1) return <span className={cx(size, 'whitespace-nowrap text-tertiary')}>{agoText(at, lang, now)}</span>
  return (
    <span className={cx(size, 'font-semibold whitespace-nowrap text-utility-yellow-700')}>
      {lang === 'vi' ? `Chờ ${h < 24 ? `${h} giờ` : `${Math.floor(h / 24)} ngày`}` : `Waiting ${h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`}`}
    </span>
  )
}

/**
 * The Needs you table (AnhTuan's Loom 16dc0b0d; designs/hub/needs-you-table.html) at the top of the AI page's whole-team
 * view: what /api/todo already returns, one row per agent in Holding their work (a card that holds its agent, with why
 * under it), Ready to ship, Approvals, then Questions (lib/needs-you.mjs).
 * A row with several asks has a chevron and a sub-row for each, each with its own buttons. A handled ask fades out (not
 * under prefers-reduced-motion), and the row goes with its last one. Hear plays the agent's saved report, as Hear from does.
 * `compact`: the AI page's right column from 1024 px (AnhTuan's Loom of 2026-11-27), a list in place of the table, each
 * ask a row (Notice) under its group, which folds under its count; the first group opens by itself.
 */
export function NeedsYou({ onHear, onOpen, className, compact }: { onHear: (agent: string, chat: string) => void; onOpen: (i: Item) => void; className?: string; compact?: boolean }) {
  const { lang, t } = useT()
  const [items, setItems] = useState<Ask[] | null>(null)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now)
  const [gone, setGone] = useState<Set<string>>(new Set()) // handled and faded out
  const [fading, setFading] = useState<Set<string>>(new Set()) // handled, fading
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [folds, setFolds] = useState<Record<string, boolean>>({}) // the list's groups he opened or closed
  const [sends, setSends] = useState<Record<string, Send>>({})

  // the same list My to-do reads, every 30 s; no new store
  useEffect(() => {
    const vi = readLang() === 'vi'
    const load = () =>
      fetch('/api/todo')
        .then(async (r) => {
          const j = await r.json()
          if (!r.ok) return setError(j.error ?? (vi ? 'Không tải được danh sách việc đang chờ anh.' : 'Could not load what waits on you.'))
          setItems(j.items)
          setError('')
          setNow(Date.now())
        })
        .catch(() => setError(vi ? 'Không kết nối được máy chủ.' : 'Could not reach the server.'))
    load()
    const t = setInterval(load, 30_000)
    return () => clearInterval(t)
  }, [])

  // who each Send goes to, checked with Google by the server before its Send is on (app/api/chat-send GET, as its card)
  useEffect(() => {
    for (const i of items ?? []) {
      const p = i.proposal
      if (!p || p.kind || p.refused || !i.chat || sends[p.id]) continue
      fetch(`/api/chat-send?chat=${encodeURIComponent(i.chat)}&proposal=${encodeURIComponent(p.id)}`)
        .then(async (r) => {
          const j = await r.json()
          setSends((s) => ({ ...s, [p.id]: r.ok ? j : { label: '', sendable: false, missing: true } }))
        })
        .catch(() => setSends((s) => ({ ...s, [p.id]: { label: '', sendable: false, missing: true } })))
      queueMicrotask(() => setSends((s) => s[p.id] ? s : ({ ...s, [p.id]: { label: '', sendable: false, pending: true } })))
    }
  }, [items, sends])

  const handled = (key: string) => {
    setFading((f) => new Set(f).add(key))
    setTimeout(() => setGone((g) => new Set(g).add(key)), FADE_MS)
  }
  const groups = needsYou(items ?? [], gone) as { id: string; label: string; rows: Row[] }[]
  const people = groups.reduce((n, g) => n + g.rows.length, 0)
  const toggle = (agent: string) => setOpen((o) => (o.delete(agent) ? new Set(o) : new Set(o).add(agent)))
  const fade = (key: string) => cx('motion-safe:transition-opacity motion-safe:duration-[450ms]', fading.has(key) && 'opacity-0 motion-safe:pointer-events-none')
  const sendOf = (a: Ask) => (a.kind === 'send' && a.proposal ? (sends[a.proposal.id] ?? null) : null)
  const hear = (agent: string, chat: string) => (
    <button type="button" onClick={() => onHear(agent, chat)} aria-label={t(`Hear from ${AGENTS.find((a) => a.id === agent)?.name ?? agent}`, `Nghe báo cáo từ ${AGENTS.find((a) => a.id === agent)?.name ?? agent}`)} className={cx(btn, quiet, 'w-9 px-0 @max-[40rem]:w-11')}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M5 3.2v9.6a.6.6 0 0 0 .92.5l7.4-4.8a.6.6 0 0 0 0-1L5.92 2.7A.6.6 0 0 0 5 3.2Z" />
      </svg>
    </button>
  )

  if (compact) {
    const list = needsYouList(items ?? [], gone) as { id: string; label: string; asks: Ask[] }[]
    const count = list.reduce((n, g) => n + g.asks.length, 0)
    return (
      <section aria-label={t('Needs you', 'Cần anh xử lý')} className={className}>
        <h2 className="text-sm font-semibold text-primary">
          {t('Needs you', 'Cần anh xử lý')} <span className="font-normal text-tertiary">· {items ? count : '…'}</span>
        </h2>
        {error && <p className="mt-2 text-sm text-error-primary">{error}</p>}
        {!items && !error && <p className="mt-2 text-sm text-tertiary">{t('Reading what waits on you…', 'Đang đọc những mục đang chờ anh…')}</p>}
        {items && !error && count === 0 && <p className="mt-2 text-sm text-tertiary">{t('Nobody is waiting on you.', 'Không có ai đang chờ anh.')}</p>}
        {list.map((g, i) => {
          const shown = folds[g.id] ?? i === 0
          return (
            <div key={g.id} className="mt-2">
              <h3>
                <button
                  type="button"
                  aria-expanded={shown}
                  onClick={() => setFolds((f) => ({ ...f, [g.id]: !shown }))}
                  className="-mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold text-tertiary outline-focus-ring hover:bg-primary_hover hover:text-secondary focus-visible:outline-2"
                >
                  <Chevron open={shown} />
                  {needsYouGroupLabel(g.id, g.label, lang)} <span className="font-normal">· {g.asks.length}</span>
                </button>
              </h3>
              {shown && (
                <ul className="divide-y divide-secondary">
                  {g.asks.map((a) => (
                    <Notice key={a.key} ask={a} send={sendOf(a)} now={now} fade={fade(a.key)} onOpen={onOpen} onDone={handled} />
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </section>
    )
  }

  return (
    <section aria-label={t('Needs you', 'Cần anh xử lý')} className={className}>
      <div className="overflow-hidden rounded-xl bg-primary shadow-xs ring-1 ring-secondary ring-inset @container">
        <div className="flex items-center gap-3 border-b border-secondary px-5 py-4 @max-[40rem]:px-4">
          <h2 className="text-md font-semibold text-primary">{t('Needs you', 'Cần anh xử lý')}</h2>
          {items && (
            <span className="rounded-full bg-utility-brand-50 px-2.5 py-px text-xs font-semibold text-utility-brand-700 ring-1 ring-utility-brand-200 ring-inset">
              {people} {lang === 'vi' ? 'người' : people === 1 ? 'person' : 'people'}
            </span>
          )}
        </div>
        <div aria-hidden="true" className={cx('hidden gap-x-4 border-b border-secondary bg-secondary px-5 py-2.5 text-xs font-semibold text-tertiary @[40rem]:grid', COLS)}>
          <span />
          <span>{t('Who', 'Ai')}</span>
          <span>{t('Ask', 'Yêu cầu')}</span>
          <span>{t('Waiting', 'Đang chờ')}</span>
          <span className="text-right">{t('Action', 'Thao tác')}</span>
        </div>
        {error && <p className="px-5 py-3 text-sm text-error-primary">{error}</p>}
        {!items && !error && <p className="px-5 py-4 text-sm text-tertiary">{t('Reading what waits on you…', 'Đang đọc những mục đang chờ anh…')}</p>}
        {items && !error && people === 0 && (
          <p className="px-5 py-10 text-center text-sm text-tertiary">
            <b className="mb-1 block text-md text-primary">{t('Nobody is waiting on you', 'Không có ai đang chờ anh')}</b>
            {t('Nothing needs your tap right now.', 'Hiện không có mục nào cần anh bấm duyệt.')}
          </p>
        )}
        {groups.map((g) => {
          let n = 0
          return (
            <div key={g.id}>
              <h3 className="border-b border-secondary bg-secondary px-5 py-2 text-xs font-semibold tracking-wide text-quaternary uppercase @max-[40rem]:px-4">
                {needsYouGroupLabel(g.id, g.label, lang)}
              </h3>
              {g.rows.map((r) => {
                const many = r.asks.length > 1
                const top = r.asks[0]
                const isOpen = open.has(r.agent)
                const key = r.asks.map((a) => a.key).join()
                return (
                  <div key={r.agent} className={cx('border-b border-secondary last:border-b-0', n++ % 2 ? 'bg-primary_hover' : 'bg-primary')}>
                    <div className={cx('grid gap-x-4 gap-y-2 px-5 py-3 @max-[40rem]:px-4 @max-[40rem]:py-3.5 @[40rem]:items-center', COLS, !many && fade(top.key), 'grid-cols-[1.75rem_minmax(0,1fr)_auto]')}>
                      {many ? (
                        <button
                          type="button"
                          onClick={() => toggle(r.agent)}
                          aria-expanded={isOpen}
                          aria-label={t(`${isOpen ? 'Hide' : 'Show'} ${r.asks.length} asks from ${r.name}`, `${isOpen ? 'Ẩn' : 'Hiện'} ${r.asks.length} yêu cầu từ ${r.name}`)}
                          className="flex size-7 cursor-pointer items-center justify-center rounded-md text-tertiary outline-focus-ring hover:bg-tertiary focus-visible:outline-2 @max-[40rem]:h-11"
                        >
                          <Chevron open={isOpen} />
                        </button>
                      ) : (
                        <span aria-hidden="true" />
                      )}
                      <Who id={r.agent} name={r.name} />
                      <span className="col-span-2 col-start-2 min-w-0 @[40rem]:col-span-1 @[40rem]:col-start-auto">
                        {many ? (
                          <span className="text-sm text-secondary">
                            <span className="line-clamp-2 break-words">
                              {top.kind === 'send' ? `${t('Send: To', 'Gửi tới')} ${(sendOf(top)?.missing ? t('unknown', 'không rõ') : sendOf(top)?.pending || !sendOf(top) ? t('checking…', 'đang kiểm tra…') : sendOf(top)?.label)}` : top.text}
                            </span>
                            <span className="mt-1 inline-block rounded-full bg-utility-brand-50 px-2 py-px text-xs font-semibold text-utility-brand-700 ring-1 ring-utility-brand-200 ring-inset">
                              {r.asks.length} {t('asks', 'yêu cầu')}
                            </span>
                            <HoldLine text={top.holds} className="mt-1" />
                          </span>
                        ) : (
                          <AskText ask={top} send={sendOf(top)} />
                        )}
                      </span>
                      <span className="@max-[40rem]:col-start-3 @max-[40rem]:row-start-1 @max-[40rem]:self-center">{waitCell(r.at, now, 'text-sm', lang)}</span>
                      <span className="col-span-2 col-start-2 flex items-start justify-end gap-2 @max-[40rem]:justify-start @[40rem]:col-span-1 @[40rem]:col-start-auto">
                        {hear(r.agent, top.chat)}
                        {!many && <Action ask={top} send={sendOf(top)} onOpen={onOpen} onDone={handled} />}
                      </span>
                    </div>
                    {many && isOpen && (
                      <div key={key} className="border-t border-secondary bg-secondary">
                        {r.asks.map((a) => (
                          <div
                            key={a.key}
                            className={cx(
                              'relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-secondary px-5 py-2.5 last:border-b-0 @max-[40rem]:py-3 @max-[40rem]:pr-4 @max-[40rem]:pl-11 @[40rem]:grid-cols-[1.75rem_11rem_minmax(0,1fr)_5.5rem_auto]',
                              'before:absolute before:inset-y-0 before:left-[2.4rem] before:border-l-2 before:border-primary before:content-[""] @max-[40rem]:before:left-[1.6rem]',
                              fade(a.key),
                            )}
                          >
                            <span className="hidden @[40rem]:col-span-2 @[40rem]:block" />
                            <AskText ask={a} send={sendOf(a)} />
                            <span className="@max-[40rem]:col-start-2 @max-[40rem]:row-start-1">{waitCell(a.at, now, 'text-sm', lang)}</span>
                            <span className="col-span-2 flex items-start justify-end gap-2 @max-[40rem]:justify-start @[40rem]:col-span-1">
                              {hear(a.agent, a.chat)}
                              <Action ask={a} send={sendOf(a)} onOpen={onOpen} onDone={handled} />
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </section>
  )
}
