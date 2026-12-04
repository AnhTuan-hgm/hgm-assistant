'use client'

import { useEffect, useRef, useState, type ComponentProps, type DragEvent, type ReactNode } from 'react'
import { File06, RefreshCw01, Upload01, XClose } from '@untitledui/icons'
import { Mark, SiteCell, type Agent, type Doing } from '@/components/agent-orbit'
import { uploadOne } from '@/components/attachments'
import { TeamCalendar } from '@/components/team-calendar'
import { Frame, quiet } from '@/components/dialogs'
import { waitCell } from '@/components/needs-you'
import { AGENTS, DEVELOPERS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import type { Lang } from '@/lib/frame'
import {
  agentNever,
  agentReads,
  agoText,
  localeOf,
  queueWhyText,
  readLang,
  refreshChangedText,
  toolGroupName,
  toolGroupNote,
  toolMayLabel,
  useT,
} from '@/lib/i18n'
import { CLAUDE_ACCOUNTS } from '@/lib/settings.mjs'
import { addDays, dayOf, finished, oneLine, prOf, whatDone } from '@/lib/team-calendar.mjs'

type Site = { name: string; domain: string; status: string; repos: string[]; netlify: string[] }
type Report = { id: string; at: string; agent: string; chat: string; asked: string; said: string }
type PR = { url: string; repo: string; number: number; title: string; createdAt: string; dev: string }
/** What the page has on the agent already: their list's lines (state and lateness). */
type Lines = { status?: string; late?: boolean }[]
/** One line of a card's details: a link, or a chat to open, with whose it is. */
type Row = { key: string; title: string; sub?: string; href?: string; agent?: string; chat?: string }
/**
 * A number on the page. A tap shows what is behind it (AnhTuan's Loom of 2026-11-09, 8:21 PM, tapping Websites: "to get
 * the information, click on this"): its `rows` in a dialog, the part of the page with them (`jump`, an element id), or
 * `act`, the panel with them (their chats' sidebar beside the chat).
 */
type Card = { label: string; value: string | number; sub: string; tone?: 'warning'; rows?: () => Row[] | Promise<Row[]>; jump?: string; act?: () => void }

const WEEK_MS = 7 * 24 * 3600_000
const RANK: Record<string, number> = { current: 0, onboarding: 1, '': 2 }
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
/** "13 current clients, 2 onboarding", from the registry's client statuses (registry/data/clients.json). */
const clients = (sites: Site[], lang: Lang) => {
  const n = (status: string) => sites.filter((s) => s.status === status).length
  if (lang === 'vi') {
    return (
      [n('current') && `${n('current')} khách hàng hiện tại`, n('onboarding') && `${n('onboarding')} đang triển khai`]
        .filter(Boolean)
        .join(', ') || 'Repo riêng'
    )
  }
  return [n('current') && `${n('current')} current clients`, n('onboarding') && `${n('onboarding')} onboarding`].filter(Boolean).join(', ') || 'Their own repos'
}
const siteStatusText = (status: string, lang: Lang) => {
  if (lang !== 'vi') return status
  if (status === 'current') return 'hiện tại'
  if (status === 'onboarding') return 'đang triển khai'
  return status
}
const when = (iso: string, lang: Lang) => new Date(iso).toLocaleString(localeOf(lang), { weekday: 'short', hour: 'numeric', minute: '2-digit' })
const byId = Object.fromEntries(AGENTS.map((a) => [a.id, a])) as Record<string, Agent>

const label = (day: string, lang: Lang) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(localeOf(lang), { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })

/** Whose open PRs are theirs: Leo's page has his team's too, Luke's and Mike's, as his websites are theirs. */
const teamOf = (id: string) => (id === 'leo' ? ['leo', 'luke', 'mike'] : [id])
/** The PRs open on one of a website's repos. */
const onSite = (s: Site, prs: PR[]) => prs.filter((p) => s.repos.some((r) => same(r, p.repo)))

/** The websites an agent looks after (app/api/agents/sites): current clients first, then onboarding ones, then the rest. */
function useSites(agent: string) {
  const [sites, setSites] = useState<Site[] | null>(null)
  useEffect(() => {
    fetch(`/api/agents/sites?agent=${agent}`)
      .then((r) => (r.ok ? r.json() : { sites: [] }))
      .then((j) => setSites([...j.sites].sort((a: Site, b: Site) => (RANK[a.status] ?? 3) - (RANK[b.status] ?? 3))))
      .catch(() => setSites([]))
  }, [agent])
  return sites
}

/**
 * Finished jobs per day as columns (AnhTuan's Loom of 2026-11-09, 8:40 PM: "for the agent dashboard ... trending, a bar
 * chart"), one series so no legend, the title names it. Columns at most 24px, a 4px rounded top on a square baseline,
 * the count on the cap of today's and the tallest; each column is a button: hover or focus shows its day and count, a tap
 * lists that day's jobs. The same counts as a table for a screen reader. A card (Panel), as every part of the page is.
 */
function JobsChart({ title, days, today, counts, onDay }: { title: string; days: string[]; today: string; counts: number[]; onDay: (i: number) => void }) {
  const { lang, t } = useT()
  const max = Math.max(1, ...counts)
  const top = counts.indexOf(Math.max(...counts))
  return (
    <Panel title={title} action={<span className="text-xs text-tertiary tabular-nums">{t(`${counts.reduce((a, b) => a + b, 0)} in all`, `Tổng ${counts.reduce((a, b) => a + b, 0)}`)}</span>}>
      <div aria-hidden="true" className="mt-3 flex h-28 items-end gap-2 border-b border-secondary">
        {counts.map((n, i) => (
          <button
            key={days[i]}
            type="button"
            tabIndex={-1}
            onClick={() => onDay(i)}
            className="group relative flex h-full flex-1 cursor-pointer flex-col items-center justify-end outline-hidden"
          >
            <span className="pointer-events-none absolute -top-1 z-10 hidden -translate-y-full rounded-md bg-primary-solid px-2 py-1 text-xs whitespace-nowrap text-white shadow-lg group-hover:block">
              {label(days[i], lang)}: {t(`${n} finished`, `${n} việc xong`)}
            </span>
            {(i === top || days[i] === today) && n > 0 && <span className="mb-1 text-xs font-medium text-secondary tabular-nums">{n}</span>}
            {n > 0 && <span style={{ height: `${(n / max) * 100}%` }} className="w-full max-w-6 min-h-1 rounded-t-[4px] bg-fg-brand-primary group-hover:opacity-80" />}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex gap-2">
        {days.map((d) => (
          <span key={d} className={cx('flex-1 text-center text-xs', d === today ? 'font-semibold text-primary' : 'text-tertiary')}>
            {d === today ? t('Today', 'Hôm nay') : label(d, lang).split(',')[0]}
          </span>
        ))}
      </div>
      {/* keyboard and screen reader: the same counts, each day a button that lists its jobs */}
      <ul className="sr-only">
        {days.map((d, i) => (
          <li key={d}>
            <button type="button" onClick={() => onDay(i)}>
              {label(d, lang)}: {t(`${counts[i]} finished`, `${counts[i]} việc xong`)}
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/** A card's details: each line with its agent's face, a link out or its chat. */
function Details({ title, rows, onOpenChat, onClose }: { title: string; rows: Row[] | null; onOpenChat: (agent: string, chat: string) => void; onClose: () => void }) {
  const { t } = useT()
  return (
    <Frame title={title} onClose={onClose} className="max-w-160">
      {!rows && <p className="mt-3 text-sm text-tertiary">{t('Loading…', 'Đang tải…')}</p>}
      {rows && !rows.length && <p className="mt-3 text-sm text-tertiary">{t('Nothing here right now.', 'Hiện chưa có mục nào.')}</p>}
      {!!rows?.length && (
        <ul className="mt-3 max-h-[60vh] divide-y divide-secondary overflow-y-auto">
          {rows.map((r) => (
            <li key={r.key} className="flex items-start gap-3 py-2.5">
              {r.agent && byId[r.agent] && <Mark agent={byId[r.agent]} className="mt-0.5 size-6 shrink-0" />}
              <span className="min-w-0 flex-1">
                {r.href ? (
                  <a href={r.href} target="_blank" rel="noreferrer" className="rounded text-sm font-medium break-words text-primary outline-focus-ring hover:underline focus-visible:outline-2">
                    {r.title}
                  </a>
                ) : (
                  <span className="text-sm font-medium break-words text-primary">{r.title}</span>
                )}
                {r.sub && <span className="block text-xs text-tertiary">{r.sub}</span>}
              </span>
              {r.agent && r.chat && (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onOpenChat(r.agent ?? '', r.chat ?? '')
                  }}
                  className="shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
                >
                  {t('Open chat', 'Mở chat')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex">
        <button type="button" onClick={onClose} className={quiet}>
          {t('Close', 'Đóng')}
        </button>
      </div>
    </Frame>
  )
}

/**
 * A card of the agent page's right column, as his AI Team app draws its own right column (its ui.jsx Card and rail.jsx
 * AgentRail; AnhTuan's Loom of 2026-11-26: "both shadow and layout, don't just change the font color"): a surface with
 * the app's 16px corners, its card shadow and a hairline ring (dark: no shadow, a lighter ring), 16px inside, and a
 * title row, the title left and its action right (`action`, a `cardAction` button). The left column's parts are cards
 * too, its number tiles in the same look (`cardLook`; AnhTuan's Loom of 2026-11-26: "all of these are made like this card
 * design, the color, the background, shadow effect, all the same"), the Working now box aside.
 */
export const cardLook = 'rounded-[1rem] bg-primary p-4 shadow-card ring-1 ring-zinc-950/5 dark:shadow-none dark:ring-white/10'
export function Panel({ title, action, className, children, ...rest }: { title: ReactNode; action?: ReactNode } & Omit<ComponentProps<'section'>, 'title'>) {
  return (
    <section {...rest} className={cx(cardLook, className)}>
      <div className="mb-1 flex items-center gap-2">
        <h2 className="mr-auto text-sm font-semibold text-primary">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** A card's action, the app's small quiet button: 32px, its 12px corners, zinc-700 on a zinc-300 ring. */
export const cardAction =
  'flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[0.75rem] px-3 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-50'

/** A text field and a solid button on an agent's page. */
const field = 'h-10 rounded-lg bg-primary px-3 text-sm text-primary shadow-xs ring-1 ring-primary ring-inset outline-hidden focus:ring-2 focus:ring-brand'
const solid = 'h-10 cursor-pointer rounded-lg bg-brand-solid px-4 text-sm font-semibold text-primary_on-brand outline-focus-ring hover:bg-brand-solid_hover focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-50'

type MeetLine = { t: string; speaker: string; text: string }
type Bot = { agent: string; url: string; name: string; status: string; why: string; at: string; lines: MeetLine[] }
const LIVE = ['joining', 'waiting', 'in call']
const MEET_SAYS: Record<string, { en: string; vi: string }> = {
  joining: { en: 'Joining the call', vi: 'Đang tham gia cuộc gọi' },
  waiting: { en: 'Waiting to be let in', vi: 'Đang chờ được duyệt vào' },
  'in call': { en: 'In the call', vi: 'Đang trong cuộc gọi' },
}

/**
 * An agent joins a Google Meet and listens (lib/meet-bot.mjs; AnhTuan in Olivia's chat, 2026-11-13: "Have Lucas or any
 * agent can join the google meeting"): a Meet link and Join, then where the call stands, the newest lines of Meet's
 * captions and Leave. One agent at a time, read again every 3 seconds while a call is live. The agent never speaks or
 * writes in the call.
 */
function AgentMeet({ agent }: { agent: Agent }) {
  const { lang, t } = useT()
  const [bot, setBot] = useState<Bot | null>(null)
  const [link, setLink] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [left, setLeft] = useState('') // the call he pressed Leave on, by its start
  const live = !!bot && LIVE.includes(bot.status)
  useEffect(() => {
    let gone = false
    const read = () =>
      fetch('/api/meet/bot')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => !gone && j && setBot(j.bot))
        .catch(() => {})
    read()
    const timer = live ? setInterval(read, 3000) : undefined
    return () => {
      gone = true
      clearInterval(timer)
    }
  }, [live])
  const send = async (method: 'POST' | 'DELETE', body: object = {}) => {
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/meet/bot', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error ?? (readLang() === 'vi' ? 'Chưa thực hiện được. Thử lại nhé.' : 'Not done. Try again.'))
      setBot(j.bot)
      if (method === 'POST') setLink('')
    } catch (err) {
      setError((err as Error).message)
    }
    setBusy(false)
  }
  const mine = bot?.agent === agent.id
  const elsewhere = live && !mine ? (byId[bot.agent]?.name ?? bot.agent) : ''
  const alert = error && (
    <p role="alert" className="mt-2 text-sm text-error-primary">
      {error}
    </p>
  )
  if (bot && mine && live)
    return (
      <Panel
        aria-label={t(`${agent.name} in a Google Meet`, `${agent.name} đang trong Google Meet`)}
        title="Google Meet"
        action={
          <button
            type="button"
            disabled={busy || left === bot.at}
            onClick={() => {
              setLeft(bot.at)
              void send('DELETE')
            }}
            className={cardAction}
          >
            {left === bot.at ? t('Leaving…', 'Đang rời…') : t('Leave', 'Rời cuộc gọi')}
          </button>
        }
      >
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className={cx('mt-1.5 size-2 shrink-0 rounded-full motion-safe:animate-pulse', bot.status === 'in call' ? 'bg-utility-green-500' : 'bg-utility-yellow-500')} />
          <p className="min-w-0 flex-1 text-sm break-words text-primary">
            <span className="font-semibold">{MEET_SAYS[bot.status]?.[lang] ?? bot.status}</span>
            <span className="text-tertiary"> {t(`as ${bot.name}`, `dưới tên ${bot.name}`)} · </span>
            <a href={bot.url} target="_blank" rel="noreferrer" className="rounded text-tertiary outline-focus-ring hover:text-primary hover:underline focus-visible:outline-2">
              {bot.url.replace(/^https:\/\//, '')}
            </a>
          </p>
        </div>
        {bot.why && <p className="mt-1 text-xs text-tertiary">{bot.why}</p>}
        {bot.status === 'in call' &&
          (bot.lines.length ? (
            <ul aria-label={t("Newest lines from Meet's captions", 'Các dòng phụ đề mới nhất từ Meet')} className="mt-3 space-y-1.5 border-t border-secondary pt-3">
              {bot.lines.map((l, i) => (
                <li key={`${l.t}-${i}`} className="text-sm break-words text-secondary">
                  <span className="text-xs text-tertiary tabular-nums">{new Date(l.t).toLocaleTimeString(localeOf(lang), { hour: 'numeric', minute: '2-digit' })}</span>{' '}
                  <span className="font-semibold text-primary">{l.speaker}:</span> {l.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-tertiary">{t("Nothing said yet. Lines show here as Meet's captions finish them.", 'Chưa có ai nói. Phụ đề từ Meet sẽ hiện ở đây.')}</p>
          ))}
        {alert}
      </Panel>
    )
  return (
    <Panel aria-label="Google Meet" title={<label htmlFor={`meet-${agent.id}`}>{t('Join a Google Meet', 'Tham gia Google Meet')}</label>}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (link.trim() && !busy && !elsewhere) void send('POST', { agent: agent.id, url: link.trim() })
        }}
        className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2"
      >
        <input
          id={`meet-${agent.id}`}
          value={link}
          onChange={(e) => setLink(e.target.value)}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="meet.google.com/abc-defg-hij"
          className={cx(field, 'min-w-56 flex-1')}
        />
        <button type="submit" disabled={!link.trim() || busy || !!elsewhere} className={solid}>
          {busy ? t('Joining…', 'Đang vào…') : t('Join', 'Tham gia')}
        </button>
      </form>
      <p className="mt-1.5 text-xs text-tertiary">
        {elsewhere
          ? t(`${elsewhere} is in a Google Meet now. One agent at a time.`, `${elsewhere} đang ở trong một cuộc gọi Google Meet. Mỗi lần chỉ một agent tham gia.`)
          : t(
              `Joins as the guest “${agent.name} (HGM AI)”, camera and mic off, and listens through Meet’s captions once someone in the call lets ${agent.name} in. Never speaks or writes there.`,
              `Tham gia với tư cách khách “${agent.name} (HGM AI)”, tắt camera và mic, và nghe qua phụ đề Meet khi có người trong cuộc gọi duyệt cho ${agent.name} vào. Không bao giờ nói hoặc nhắn trong cuộc gọi.`,
            )}
      </p>
      {bot && mine && bot.status === 'error' && (
        <p role="alert" className="mt-2 text-sm text-error-primary">
          {t('Could not join.', 'Không tham gia được.')} {bot.why}
        </p>
      )}
      {bot && mine && bot.status === 'ended' && (
        <p className="mt-2 text-sm text-tertiary">
          {t('Left the call', 'Đã rời cuộc gọi')}
          {bot.why ? `: ${bot.why}` : ''}.
        </p>
      )}
      {alert}
    </Panel>
  )
}

/**
 * The numbers of an agent's Summary tab on the AI page (AnhTuan's Loom "Agent features, calendar and designer overview",
 * 2026-11-09: "each one has their own overview ... be creative, like Lucas, how many websites he is managing"), under
 * what they hold (AgentHolding): Working now, numbers about their work, the jobs they finished each day, and for a
 * developer the websites they look after with each one's open PRs. Each number and website opens what is behind it. Their
 * work table follows it, their chats sit in the sidebar beside their chat on the Conversation tab (`onChats` opens it),
 * and who they are heads their Job description tab (components/agent-orbit.tsx; AnhTuan in Olivia's chat, 2026-12-01).
 * `waiting`: his Run, Send and Push live cards. `working`: while they are at work, its line, "<what> · <why> · N min",
 * and the chat it runs in, with Open chat (AnhTuan's Loom, 2026-11-11: "I see Noah is working, Luke is working, but I
 * don't know what and why they are working").
 */
export function AgentOverview({ agent, lines, prs, chats, waiting, working, onOpenChat, onChats }: { agent: Agent; lines: Lines | null; prs: PR[]; chats: { updatedAt: string }[]; waiting: number; working: { line: string; chat: Doing['chat'] } | null; onOpenChat: (agent: string, chat: string) => void; onChats: () => void }) {
  const { lang, t } = useT()
  const sites = useSites(agent.id)
  const [reports, setReports] = useState<Report[]>([])
  const [shown, setShown] = useState<{ title: string; rows: Row[] | null } | null>(null)
  // one per agent (its key in agent-orbit.tsx), so nothing of the last agent's shows while these load
  useEffect(() => {
    fetch(`/api/agents/reports?since=${encodeURIComponent(new Date(Date.now() - WEEK_MS).toISOString())}`)
      .then((r) => (r.ok ? r.json() : { reports: [] }))
      .then((j) => setReports(j.reports))
      .catch(() => {})
  }, [agent.id])
  const team = teamOf(agent.id)
  const theirPrs = prs.filter((p) => team.includes(p.dev))
  const jobs = reports.filter((r) => r.agent === agent.id && finished(r))
  const today = dayOf(new Date().toISOString())
  const todays = reports.filter((r) => dayOf(r.at) === today)
  const open = (lines ?? []).filter((l) => l.status !== 'done')
  const needs = open.filter((l) => l.status === 'needs').length
  const late = open.filter((l) => l.late).length
  const oldest = theirPrs.reduce((a, p) => (!a || p.createdAt < a ? p.createdAt : a), '')
  const prsOf = (s: Site) => onSite(s, theirPrs)
  const prRow = (p: PR): Row => ({
    key: p.url,
    title: p.title,
    sub: `${p.repo.split('/').pop()} #${p.number} · ${t('opened', 'mở')} ${agoText(p.createdAt, lang)}`,
    href: p.url,
    agent: p.dev,
  })
  // the last 7 days' finished jobs, theirs, or the whole team's on Sophia's page, who has none of her own
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const charted = reports.filter((r) => finished(r) && (agent.id === 'sophia' || r.agent === agent.id))
  const perDay = week.map((d) => charted.filter((r) => dayOf(r.at) === d))
  const reportRow = (r: Report): Row => ({ key: r.id, title: (finished(r) ? whatDone(r) : oneLine(r.said)) || r.asked, sub: when(r.at, lang), href: prOf(r.said) || undefined, agent: r.agent, chat: r.chat || undefined })
  /** One website's details: the site, its repos and its open PRs. */
  const siteRows = (s: Site): Row[] => [
    ...(s.domain ? [{ key: 'site', title: s.domain, sub: s.status ? t(`Client ${s.status}`, `Khách ${siteStatusText(s.status, lang)}`) : t('The live site', 'Trang chính'), href: `https://${s.domain}` }] : []),
    ...s.repos.map((r) => ({ key: r, title: r, sub: t('Code on GitHub', 'Mã nguồn trên GitHub'), href: `https://github.com/${r}` })),
    ...prsOf(s).map(prRow),
  ]
  const list: Card = {
    label: t('On their list', 'Trong danh sách'),
    value: lines ? open.length : '…',
    sub: needs ? t(`${needs} need you`, `${needs} việc cần anh`) : t('Nothing waiting on you', 'Không có gì chờ anh'),
    tone: needs ? 'warning' : undefined,
    jump: 'agent-work',
  }
  const done: Card = {
    label: t('Finished this week', 'Xong trong tuần'),
    value: jobs.length,
    sub: jobs[0] ? whatDone(jobs[0]) : t('No finished jobs yet', 'Chưa có việc nào hoàn thành'),
    rows: () => jobs.map(reportRow),
  }
  const talks = (who: string, whoVi: string): Card => ({
    label: t(`Chats with ${who}`, `Chat với ${whoVi}`),
    value: chats.length,
    sub: chats[0] ? `${t('Last', 'Gần nhất')} ${agoText(chats[0].updatedAt, lang)}` : t('None yet', 'Chưa có'),
    act: onChats,
  })
  // his cards waiting for a tap, from his to-do (app/api/todo), each with the chat it is in
  const cardsWaiting = () =>
    fetch('/api/todo')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((j: { items: { key: string; card?: boolean; agent: string; name: string; chat: string; at: string; text: string }[] }) =>
        j.items.filter((i) => i.card).map((i) => ({ key: i.key, title: i.text, sub: `${i.name} · ${agoText(i.at, readLang())}`, agent: i.agent, chat: i.chat || undefined })),
      )
      .catch(() => [])
  const cards: Card[] =
    agent.id === 'sophia'
      ? [
          // her list is his late and due-today Asana tasks; the team reports to her, so she has no reports of her own
          { label: t('Your tasks late', 'Việc trễ hạn của anh'), value: lines ? late : '…', sub: late ? t('In Asana, past their date', 'Trong Asana, đã quá hạn') : t('Nothing late', 'Không có việc trễ'), tone: late ? 'warning' : undefined, jump: 'agent-work' },
          { label: t('Due today', 'Đến hạn hôm nay'), value: lines ? open.length - late : '…', sub: t('Your Asana tasks', 'Việc Asana của anh'), jump: 'agent-work' },
          { label: t('Waiting for your tap', 'Đang chờ anh bấm'), value: waiting, sub: t('Run, Send or Push live cards', 'Thẻ Chạy, Gửi hoặc Đẩy lên bản chính'), rows: cardsWaiting },
          { label: t('Team reports today', 'Báo cáo nhóm hôm nay'), value: todays.length, sub: todays[0] ? `${t('Latest', 'Mới nhất')} ${agoText(todays[0].at, lang)}` : t('None yet', 'Chưa có'), rows: () => todays.map(reportRow) },
        ]
      : agent.id === 'emma'
        ? [
            { label: t('Still need someone', 'Cần người xử lý'), value: lines ? open.length : '…', sub: t('In the client and team spaces', 'Trong các phòng khách hàng và nhóm'), jump: 'agent-work' },
            { label: t('For you to answer', 'Chờ anh trả lời'), value: lines ? late : '…', sub: late ? t('Messages waiting on you', 'Tin nhắn đang chờ anh') : t('None waiting on you', 'Không có tin nào chờ anh'), tone: late ? 'warning' : undefined, jump: 'agent-work' },
            done,
            talks('her', 'cô ấy'),
          ]
        : DEVELOPERS.includes(agent.id)
          ? [
              {
                label: agent.id === 'leo' ? t("His team's websites", 'Website của nhóm') : t('Websites', 'Website'),
                value: sites ? sites.length : '…',
                sub: sites ? clients(sites, lang) : '',
                rows: () => (sites ?? []).map((s) => ({ key: s.name, title: s.name, sub: [s.domain, s.status && s.status !== 'current' && siteStatusText(s.status, lang), prsOf(s).length && (lang === 'vi' ? `${prsOf(s).length} PR đang mở` : `${prsOf(s).length} open PR${prsOf(s).length > 1 ? 's' : ''}`)].filter(Boolean).join(' · '), href: s.domain ? `https://${s.domain}` : `https://github.com/${s.repos[0]}` })),
              },
              { label: t('Open PRs', 'PR đang mở'), value: theirPrs.length, sub: oldest ? `${t('Oldest opened', 'Cũ nhất mở')} ${agoText(oldest, lang)}` : t('None open', 'Không có PR mở'), rows: () => [...theirPrs].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(prRow) },
              list,
              done,
            ]
          : [list, done, talks('them', agent.name)]
  const tap = async (c: Card) => {
    if (c.act) return c.act()
    if (c.jump) return document.getElementById(c.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (!c.rows) return
    setShown({ title: `${agent.name}: ${c.label.toLowerCase()}`, rows: null })
    const rows = await c.rows()
    setShown((s) => s && { ...s, rows })
  }
  // its parts are cards 12px apart, as the right column's were (AnhTuan's Loom of 2026-11-26)
  return (
    <div className="flex flex-col gap-3">
      {/* the dot and line on one row, Open chat under them on the left (AnhTuan's Loom of 2026-11-26: "vertical, not horizontal") */}
      {working && (
        <div className="flex flex-col gap-2 rounded-xl bg-utility-blue-50 px-4 py-3 ring-1 ring-utility-blue-200 ring-inset">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-utility-blue-500 motion-safe:animate-pulse" />
            <p className="min-w-0 text-sm break-words text-utility-blue-700">
              <span className="font-semibold">{t('Working now:', 'Đang làm:')}</span> {working.line}
            </p>
          </div>
          {working.chat && (
            <button
              type="button"
              onClick={() => working.chat && onOpenChat(agent.id, working.chat.id)}
              title={t(`Open “${working.chat.title || 'the chat'}”`, `Mở “${working.chat.title || 'đoạn chat'}”`)}
              className="cursor-pointer self-start rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
            >
              {t('Open chat', 'Mở chat')}
            </button>
          )}
        </div>
      )}
      <AgentMeet agent={agent} />
      <ul aria-label={t(`${agent.name} in numbers`, `Số liệu của ${agent.name}`)} className="grid grid-cols-2 gap-3 @min-[52rem]:grid-cols-4">
        {cards.map((c) => (
          <li key={c.label} className="flex">
            <button
              type="button"
              onClick={() => void tap(c)}
              title={c.jump || c.act ? t('Show them on this page', 'Xem trên trang này') : t('Show what this is', 'Xem chi tiết')}
              className={cx(
                cardLook,
                'flex w-full min-w-0 cursor-pointer flex-col text-left outline-focus-ring hover:ring-zinc-950/15 focus-visible:outline-2 dark:hover:ring-white/25',
                c.tone === 'warning' && 'bg-utility-yellow-50 ring-utility-yellow-200 dark:ring-utility-yellow-200',
              )}
            >
              <span className="text-sm text-tertiary">{c.label}</span>
              <span className="mt-1 text-display-xs font-semibold text-primary tabular-nums">{c.value}</span>
              <span className={cx('mt-1 line-clamp-2 text-xs', c.tone === 'warning' ? 'text-utility-yellow-700' : 'text-tertiary')}>{c.sub}</span>
            </button>
          </li>
        ))}
      </ul>
      <JobsChart
        title={agent.id === 'sophia' ? t('Jobs the team finished, last 7 days', 'Việc cả đội hoàn thành, 7 ngày qua') : t('Jobs finished, last 7 days', 'Việc hoàn thành, 7 ngày qua')}
        days={week}
        today={today}
        counts={perDay.map((d) => d.length)}
        onDay={(i) => setShown({ title: `${agent.id === 'sophia' ? t('The team', 'Cả đội') : agent.name}: ${t('finished', 'hoàn thành')} ${label(week[i], lang)}`, rows: perDay[i].map(reportRow) })}
      />
      {!!sites?.length && (
        <Panel
          title={
            <>
              {t('Websites', 'Website')} <span className="font-normal text-tertiary">· {sites.length}</span>
            </>
          }
        >
          <ul className="mt-2 grid grid-cols-1 gap-2 @min-[36rem]:grid-cols-2 @min-[60rem]:grid-cols-3">
            {sites.map((s) => {
              const n = prsOf(s).length
              return (
                <li key={s.name} className="flex">
                  <button
                    type="button"
                    onClick={() => setShown({ title: s.name, rows: siteRows(s) })}
                    title={t('Show its site, code and open PRs', 'Xem trang web, mã nguồn và PR đang mở')}
                    className="flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left ring-1 ring-secondary outline-focus-ring ring-inset hover:bg-primary_hover focus-visible:outline-2"
                  >
                    <span className="min-w-0 flex-1">
                      <SiteCell site={s} />
                    </span>
                    {s.status && s.status !== 'current' && <span className="shrink-0 text-xs text-tertiary capitalize">{siteStatusText(s.status, lang)}</span>}
                    {n > 0 && (
                      <span className="shrink-0 rounded-full bg-utility-blue-50 px-2 py-0.5 text-xs font-medium text-utility-blue-700 ring-1 ring-utility-blue-200 ring-inset">
                        {n} PR{n > 1 ? 's' : ''}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </Panel>
      )}
      {shown && <Details title={shown.title} rows={shown.rows} onOpenChat={onOpenChat} onClose={() => setShown(null)} />}
    </div>
  )
}

// lib/todo.mjs HOLD_MS, which this page cannot import (it reads the server's files): a card holds its agent's own work for
// its first 12 hours
const HOLD_MS = 12 * 3600_000
type Held = { key: string; agent: string; chat: string; at: string; text: string; card?: boolean; daily?: boolean }

/**
 * What an agent holds, at the top of their Summary tab (AnhTuan in Olivia's chat, 2026-12-01: "summary of what they
 * holding"): each card of theirs waiting for his tap (his to-do, app/api/todo), how long it has waited and how much longer
 * it holds their own work (lib/todo.mjs holds; a Daily chat card, `daily`, holds nobody), with Open chat; then their
 * To-do list and why its top item waits (lib/queue.mjs queueHolds, from the status read). `beat`, their card count from
 * that read, reads the cards again when it moves.
 */
export function AgentHolding({ agent, now, beat, queued, why, onOpenChat }: { agent: Agent; now: number; beat: number; queued: number; why: string; onOpenChat: (agent: string, chat: string) => void }) {
  const { lang, t } = useT()
  const [cards, setCards] = useState<Held[] | null>(null)
  useEffect(() => {
    fetch('/api/todo')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((j: { items: Held[] }) => setCards(j.items.filter((i) => i.card && i.agent === agent.id)))
      .catch(() => setCards([]))
  }, [agent.id, beat])
  return (
    <Panel
      title={
        <>
          {t('Waiting for your tap', 'Đang chờ anh bấm')} <span className="font-normal text-tertiary">· {cards?.length ?? '…'}</span>
        </>
      }
    >
      {!cards && <p className="mt-1 text-sm text-tertiary">{t('Loading…', 'Đang tải…')}</p>}
      {cards && !cards.length && <p className="mt-1 text-sm text-tertiary">{t(`No card of ${agent.name}'s waits for you.`, `Không có thẻ nào của ${agent.name} đang chờ anh.`)}</p>}
      {!!cards?.length && (
        <ul className="mt-1 divide-y divide-secondary">
          {cards.map((c) => {
            const left = HOLD_MS - (now - Date.parse(c.at))
            return (
              <li key={c.key} className="flex items-start gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium break-words text-primary">{c.text}</span>
                  <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-xs text-tertiary">
                    {waitCell(c.at, now, 'text-xs', lang)}
                    {!c.daily && (
                      <span>
                        {left > 0
                          ? t(`Holds ${agent.name}'s own work ${Math.ceil(left / 3600_000)}h more`, `Tạm giữ việc riêng của ${agent.name} thêm ${Math.ceil(left / 3600_000)} giờ`)
                          : t(`Held ${agent.name}'s own work its first 12h`, `Đã giữ việc riêng của ${agent.name} trong 12 giờ đầu`)}
                      </span>
                    )}
                  </span>
                </span>
                {c.chat && (
                  <button type="button" onClick={() => onOpenChat(agent.id, c.chat)} className={cardAction}>
                    {t('Open chat', 'Mở chat')}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-3 border-t border-secondary pt-3 text-sm text-secondary">
        <span className="font-semibold text-primary">
          {t('To-do', 'Việc cần làm')} · {queued}
        </span>{' '}
        {!queued ? t('Nothing waiting.', 'Không có việc nào đang chờ.') : why ? queueWhyText(why, lang) : t('The top one goes at the next look.', 'Việc đầu tiên sẽ chạy ở lượt kiểm tra tiếp theo.')}
      </p>
    </Panel>
  )
}

/**
 * One link on the Links tab: what it is (a short label, when it has one), where it goes, and when for a PR; one the agent
 * kept for themself has his × (`onRemove`).
 */
function LinkRow({ what, href, text, sub, onRemove }: { what?: string; href: string; text: string; sub?: string; onRemove?: () => void }) {
  const { t } = useT()
  return (
    <li className="group flex min-w-0 items-baseline gap-3">
      {what && <span className="w-16 shrink-0 text-xs text-tertiary">{what}</span>}
      <a href={href} target="_blank" rel="noreferrer" title={text} className="min-w-0 truncate rounded text-sm font-medium text-primary outline-focus-ring hover:underline focus-visible:outline-2">
        {text}
      </a>
      {sub && <span className="shrink-0 text-xs text-tertiary">{sub}</span>}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t(`Take off: ${text}`, `Gỡ khỏi danh sách: ${text}`)}
          title={t('Take it off for good', 'Xóa vĩnh viễn khỏi danh sách')}
          className="-my-1 ml-auto flex size-6 shrink-0 cursor-pointer items-center justify-center self-center rounded-md text-tertiary opacity-0 outline-focus-ring group-hover:opacity-100 hover:bg-primary_hover hover:text-error-primary focus-visible:opacity-100 focus-visible:outline-2 [@media(hover:none)]:opacity-100"
        >
          <XClose aria-hidden="true" className="size-4" />
        </button>
      )}
    </li>
  )
}

type OwnLink = { name: string; url: string; at: string }
const hostOf = (url: string) => url.replace(/^https:\/\//, '').split('/')[0]

/** A card's title with its count after it, as the tabs' cards show one. */
const counted = (title: string, n: number) => (
  <>
    {title} <span className="font-normal text-tertiary">· {n}</span>
  </>
)
/** One website, or its code and PRs, inside a card: a hairline box, as Summary's websites are. */
const box = 'min-w-0 rounded-xl px-3 py-2.5 ring-1 ring-secondary ring-inset'
/** Netlify's admin page of a site, by its site name in registry/data/clients.json (Netlify calls a site a project). */
const netlifyAdmin = (site: string) => `https://app.netlify.com/projects/${site}`

/**
 * An agent's Links tab (AnhTuan in Olivia's chat, 2026-12-01: "what link should I know", then "Links tab holding like:
 * Supabase link, Content Studio link"). First each website they look after (lib/sites.mjs sitesOf; Leo's are Luke's and
 * Mike's) with its live site and Netlify admin, only as the registry has them and never a guessed URL (it names no
 * Supabase project for a client site: clients.json's supabase_id is the client's row in the portal). Then their own
 * links from settings.json (`links`: Sanity Studio, Content Studio, the portal's Supabase, the portal requests) and the
 * ones they kept for themselves with a links block (lib/links.mjs, AnhTuan's Figma frame of 2026-12-02), each of those
 * with his × that takes it off for good, then each website's code on GitHub with its open PRs from the Review list, and
 * any open PR of theirs no website names. An agent with none says so in one line, never sample rows.
 */
export function AgentLinks({ agent, prs }: { agent: Agent; prs: PR[] }) {
  const { lang, t } = useT()
  const sites = useSites(agent.id)
  const [own, setOwn] = useState<OwnLink[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    fetch(`/api/agents/links?agent=${agent.id}`)
      .then((r) => (r.ok ? r.json() : { links: [] }))
      .then((j) => setOwn(j.links))
      .catch(() => setOwn([]))
  }, [agent.id])
  const takeOff = (l: OwnLink) =>
    fetch('/api/agents/links', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agent: agent.id, url: l.url }) })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(j.error ?? (readLang() === 'vi' ? 'Chưa gỡ được. Thử lại nhé.' : 'Not taken off. Try again.'))
        setOwn(j.links)
        setError('')
      })
      .catch((err: Error) => setError(err.message))
  if (!sites) return <p className="text-sm text-tertiary">{t('Loading…', 'Đang tải…')}</p>
  const theirs = prs.filter((p) => teamOf(agent.id).includes(p.dev))
  const rest = theirs.filter((p) => !sites.some((s) => onSite(s, [p]).length))
  const live = sites.filter((s) => s.domain || s.netlify.length)
  const links = agent.links.length + own.length
  const prRow = (p: PR) => <LinkRow key={p.url} what={`PR #${p.number}`} href={p.url} text={p.title} sub={`${t('opened', 'mở')} ${agoText(p.createdAt, lang)}`} />
  if (!sites.length && !links && !rest.length) return <p className="text-sm text-tertiary">{t(`${agent.name} has no websites, links or open PRs.`, `${agent.name} chưa có website, liên kết hay PR nào đang mở.`)}</p>
  const grid = 'mt-2 grid grid-cols-1 gap-2 @min-[48rem]:grid-cols-2'
  return (
    <>
      {!!live.length && (
        <Panel title={counted(t('Websites', 'Website'), live.length)}>
          <ul aria-label={t(`${agent.name}'s websites`, `Website của ${agent.name}`)} className={grid}>
            {live.map((s) => (
              <li key={s.name} className={box}>
                <SiteCell site={s} />
                <ul className="mt-2.5 flex flex-col gap-2 border-t border-secondary pt-2.5">
                  {s.domain && <LinkRow what={t('Live site', 'Trang chính')} href={`https://${s.domain}`} text={s.domain} sub={s.status && s.status !== 'current' ? siteStatusText(s.status, lang) : undefined} />}
                  {s.netlify.map((n) => (
                    <LinkRow key={n} what="Netlify" href={netlifyAdmin(n)} text={n} />
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {!!links && (
        <Panel title={counted(t('Links', 'Liên kết'), links)}>
          <ul aria-label={t(`${agent.name}'s links`, `Liên kết của ${agent.name}`)} className="mt-2 flex flex-col gap-2">
            {agent.links.map((l) => (
              <LinkRow key={l.url} href={l.url} text={l.name} sub={hostOf(l.url)} />
            ))}
            {own.map((l) => (
              <LinkRow key={l.url} href={l.url} text={l.name} sub={hostOf(l.url)} onRemove={() => takeOff(l)} />
            ))}
          </ul>
          {error && (
            <p role="alert" className="mt-2 text-sm text-error-primary">
              {error}
            </p>
          )}
        </Panel>
      )}
      {!!sites.length && (
        <Panel title={counted(t('Code and open PRs', 'Mã nguồn và PR đang mở'), sites.length)}>
          <ul aria-label={t(`${agent.name}'s code and open PRs`, `Mã nguồn và PR đang mở của ${agent.name}`)} className={grid}>
            {sites.map((s) => (
              <li key={s.name} className={box}>
                <p className="truncate text-sm font-semibold text-primary">{s.name}</p>
                <ul className="mt-2.5 flex flex-col gap-2 border-t border-secondary pt-2.5">
                  {s.repos.map((r) => (
                    <LinkRow key={r} what={t('Code', 'Mã')} href={`https://github.com/${r}`} text={r} />
                  ))}
                  {onSite(s, theirs).map(prRow)}
                  {!onSite(s, theirs).length && <li className="text-xs text-tertiary">{t('No open PRs', 'Không có PR mở')}</li>}
                </ul>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {!!rest.length && (
        <Panel title={counted(sites.length ? t('Other open PRs', 'PR mở khác') : t('Open PRs', 'PR đang mở'), rest.length)}>
          <ul className="mt-2 flex flex-col gap-2">{rest.map(prRow)}</ul>
        </Panel>
      )}
    </>
  )
}

/** lib/refresh.mjs refreshState: the last refresh's time and what changed or why it stopped, and since when one runs. */
type RefreshState = { at: string | null; changed: string; error: string; running: boolean; since: string }
/** "2:14 PM" today, else "Tue 2:14 PM". */
const clockOf = (iso: string, lang: Lang) => {
  const d = new Date(iso)
  const today = d.toDateString() === new Date().toDateString()
  return d.toLocaleString(localeOf(lang), { ...(!today && { weekday: 'short' }), hour: 'numeric', minute: '2-digit' })
}

/**
 * Refresh at the right end of an agent's tab row (AnhTuan's Figma frame of 2026-12-02, Frame 24). His tap reads every tab
 * of theirs again (`onReload`) and starts their refresh (lib/refresh.mjs): one turn of theirs that keeps their own links
 * and notes current. Its ↻ spins while that runs; then the line by it says when it ran and what changed ("2 links, 3
 * pages" or "Nothing new"), or why it stopped, and every tab is read again so what they wrote shows. Keyed by agent.
 */
export function AgentRefresh({ agent, onReload }: { agent: Agent; onReload: () => void }) {
  const { lang, t } = useT()
  const [state, setState] = useState<RefreshState | null>(null)
  const [error, setError] = useState('')
  const [tapped, setTapped] = useState(0)
  const reload = useRef(onReload)
  useEffect(() => {
    reload.current = onReload
  })
  // where theirs stands, read again every 3 s while it runs; once it ends after running here, every tab is read again
  useEffect(() => {
    let live = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let running = tapped > 0
    const read = () =>
      fetch(`/api/agents/refresh?agent=${agent.id}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j: RefreshState | null) => {
          if (!live || !j) return
          setState(j)
          if (running && !j.running) reload.current()
          running = j.running
          if (j.running) timer = setTimeout(read, 3000)
        })
        .catch(() => {})
    read()
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [agent.id, tapped])
  const tap = () => {
    reload.current()
    setError('')
    fetch('/api/agents/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agent: agent.id }) })
      .then(async (r) => {
        const j = await r.json().catch(() => null)
        if (!r.ok || !j) throw new Error(j?.error ?? (readLang() === 'vi' ? 'Không bắt đầu làm mới được. Máy chủ còn chạy không?' : 'Refresh did not start. Is the screen running?'))
        setState(j)
        setTapped((n) => n + 1)
      })
      .catch((err: Error) => setError(err.message))
  }
  const running = Boolean(state?.running)
  const bad = Boolean(error || (!running && state?.at && state.error))
  // two short lines, when and what, so the row keeps room for their tabs
  const [whenText, whatText] = error
    ? [t('Refresh did not start', 'Không làm mới được'), error]
    : running && state
      ? [`${t('Started', 'Bắt đầu')} ${clockOf(state.since, lang)}`, t('Updating links and notes…', 'Đang cập nhật liên kết và ghi chú…')]
      : state?.at
        ? state.error
          ? [`${t('Refresh stopped', 'Làm mới đã dừng')} ${clockOf(state.at, lang)}`, state.error]
          : [`${t('Refreshed', 'Đã làm mới')} ${clockOf(state.at, lang)}`, refreshChangedText(state.changed, lang)]
        : ['', '']
  return (
    // the line takes only the room their tabs leave (no width of its own), so it never pushes a tab out of view
    <div className="flex grow items-center gap-3 py-2">
      <p role="status" title={whenText && `${whenText}: ${whatText}`} className={cx('w-0 grow text-right text-xs leading-4', bad ? 'text-error-primary' : 'text-tertiary')}>
        <span className="block truncate">{whenText}</span>
        <span className={cx('block truncate font-medium', !bad && 'text-secondary')}>{whatText}</span>
      </p>
      <button
        type="button"
        disabled={running}
        aria-busy={running}
        onClick={tap}
        title={
          running
            ? t(`${agent.name} is updating their links and notes`, `${agent.name} đang cập nhật liên kết và ghi chú`)
            : t(`Read every tab again, and have ${agent.name} bring their links and notes up to date`, `Đọc lại mọi tab và nhờ ${agent.name} cập nhật các liên kết và ghi chú mới nhất`)
        }
        className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2 disabled:cursor-progress disabled:hover:bg-transparent disabled:hover:text-secondary"
      >
        <RefreshCw01 aria-hidden="true" className={cx('size-4', running && 'motion-safe:animate-spin')} />
        {t('Refresh', 'Làm mới')}
      </button>
    </div>
  )
}

type Group = { name: string; tools: string[]; may: (keyof typeof MAY)[]; claudeAi: boolean; note: string }
/** What a group of tools may do, as a pill each: reading grey, a draft blue, an edit yellow, a new image purple. */
const MAY = {
  read: { label: 'Read', className: 'bg-secondary text-secondary ring-secondary' },
  draft: { label: 'Draft', className: 'bg-utility-blue-50 text-utility-blue-700 ring-utility-blue-200' },
  edit: { label: 'Edit', className: 'bg-utility-yellow-50 text-utility-yellow-700 ring-utility-yellow-200' },
  make: { label: 'Make', className: 'bg-utility-purple-50 text-utility-purple-700 ring-utility-purple-200' },
}
const tag = 'rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset'

/**
 * An agent's Tools tab (AnhTuan in Olivia's chat, 2026-12-01: "add different tabs for each agent ... documents, tools they
 * use"): the tools their claude gets in their own chat, from the same lists the brain passes it (app/api/agents/tools,
 * lib/tools.mjs), one row per connector with what it may do; the claude.ai ones are marked, as they go off on any Claude
 * account but his own (lib/account.mjs accountTools), and say Off now while the team runs on another. Then what they read
 * and never do, their settings.json `reads` and `never`.
 */
export function AgentTools({ agent }: { agent: Agent }) {
  const { lang, t } = useT()
  const [data, setData] = useState<{ groups: Group[]; own: boolean; account: string } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    fetch(`/api/agents/tools?agent=${agent.id}`)
      .then((r) =>
        r.ok
          ? r.json()
          : Promise.reject(
              new Error(readLang() === 'vi' ? `Không tải được công cụ (${r.status}).` : `Their tools did not load (${r.status}).`),
            ),
      )
      .then(setData)
      .catch((err: Error) => setError(err.message))
  }, [agent.id])
  const [mine, ...others] = CLAUDE_ACCOUNTS
  return (
    <>
      <Panel title={counted(t('Tools', 'Công cụ'), data?.groups.length ?? 0)}>
        {error && (
          <p role="alert" className="mt-1 text-sm text-error-primary">
            {error}
          </p>
        )}
        {!data && !error && <p className="mt-1 text-sm text-tertiary">{t('Loading…', 'Đang tải…')}</p>}
        {data && (
          <>
            <p className="mt-1 text-xs text-tertiary">
              {data.own
                ? t(
                    `What ${agent.name} can use in their own chat. Those marked “Your account only” go off while the team runs on another Claude account (${others.map((a) => a.name).join(', ')}).`,
                    `Những công cụ ${agent.name} có thể dùng trong đoạn chat riêng. Các mục có nhãn “Chỉ tài khoản của anh” sẽ tắt khi cả đội đang chạy bằng tài khoản Claude khác (${others.map((a) => a.name).join(', ')}).`,
                  )
                : t(
                    `The team runs on ${data.account}'s Claude account now, so those marked “Off now” are off until you pick ${mine?.name} again.`,
                    `Cả đội đang dùng tài khoản Claude của ${data.account}, nên các mục “Đang tắt” sẽ tạm ngưng cho tới khi anh chọn lại ${mine?.name}.`,
                  )}
            </p>
            <ul className="mt-1 divide-y divide-secondary">
              {data.groups.map((g) => (
                <li key={g.name} className="flex flex-col gap-1.5 py-3 @min-[40rem]:flex-row @min-[40rem]:gap-4">
                  <span className="text-sm font-medium text-primary @min-[40rem]:w-40 @min-[40rem]:shrink-0">{toolGroupName(g.name, lang)}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex flex-wrap items-center gap-1.5">
                      {g.may.map((m) => (
                        <span key={m} className={cx(tag, MAY[m].className)}>
                          {toolMayLabel(m, lang)}
                        </span>
                      ))}
                      {g.claudeAi && (
                        <span className={cx(tag, data.own ? 'text-tertiary ring-secondary' : 'bg-utility-red-50 text-utility-red-700 ring-utility-red-200')}>
                          {data.own ? t('Your account only', 'Chỉ tài khoản của anh') : t('Off now', 'Đang tắt')}
                        </span>
                      )}
                    </span>
                    {g.note && <span className="text-sm text-secondary">{toolGroupNote(g.note, lang)}</span>}
                    <span className="text-xs break-words text-tertiary">{g.tools.map((toolName) => toolName.replace(/_/g, ' ')).join(', ')}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>
      <Panel title={t('Reads', 'Được đọc')}>
        <Bullets lines={agentReads(agent.id, agent.reads, lang)} />
      </Panel>
      <Panel title={t('Never', 'Không bao giờ làm')}>
        <Bullets lines={agentNever(agent.id, agent.never, lang)} />
      </Panel>
    </>
  )
}

function Bullets({ lines }: { lines: string[] }) {
  return (
    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-secondary">
      {lines.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  )
}

/** The next half hour from now, as a datetime-local input wants it ("2026-11-09T17:30"). */
function nextHalfHour(now = new Date()) {
  const d = new Date(now)
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * His tasks for an agent at a set time (AnhTuan's Loom of 2026-11-09, 8:40 PM: "add the task to this agent ... he do a
 * work at 5:30 ... as long as my laptop is open he will be able to do at that time"): what, and when; each goes on their
 * To-do list with that time (lib/queue.mjs `when`) and starts then as a turn in their latest chat, once they are free, unless
 * the team is paused or a card of theirs from the last 12 hours waits for his tap. Their week follows, with these on it.
 * His Refresh (AgentRefresh) reads it again (`fresh`), keeping a task he is typing.
 */
export function AgentSchedule({ agent, fresh = 0, onOpenChat }: { agent: Agent; fresh?: number; onOpenChat: (agent: string, chat: string) => void }) {
  const { lang, t } = useT()
  const [items, setItems] = useState<{ id: string; text: string; when?: string }[] | null>(null)
  const [text, setText] = useState('')
  const [when, setWhen] = useState(nextHalfHour)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0) // the calendar below reads again after each change
  const take = (j: { items?: { id: string; text: string; when?: string }[] }) => {
    setItems((j.items ?? []).filter((x) => x.when).sort((a, b) => (a.when ?? '').localeCompare(b.when ?? '')))
    setVersion((v) => v + 1)
  }
  useEffect(() => {
    fetch(`/api/agents/queue?agent=${agent.id}`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then(take)
      .catch(() => setItems([]))
  }, [agent.id, fresh])
  const send = (method: 'POST' | 'DELETE', body: object) =>
    fetch('/api/agents/queue', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agent: agent.id, ...body }) }).then(async (r) => {
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error ?? (readLang() === 'vi' ? 'Chưa lưu được. Thử lại nhé.' : 'Not saved. Try again.'))
      take(j)
    })
  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim() || !when || busy) return
    setBusy(true)
    setError('')
    try {
      await send('POST', { text: text.trim(), when: new Date(when).toISOString() })
      setText('')
    } catch (err) {
      setError((err as Error).message)
    }
    setBusy(false)
  }
  return (
    <Panel id="agent-schedule" aria-label={t(`${agent.name}'s schedule`, `Lịch của ${agent.name}`)} title={t('Schedule', 'Lịch trình')} className="scroll-mt-4">
      <p className="mt-1 text-xs text-tertiary">
        {t(
          `Give ${agent.name} a task for a set time. ${agent.name} starts it then, after hours too, as long as the screen is running on your laptop; if busy, as soon as free.`,
          `Giao cho ${agent.name} một việc vào giờ hẹn. ${agent.name} sẽ bắt đầu đúng giờ đó (kể cả ngoài giờ), miễn máy chủ vẫn đang mở trên laptop của anh; nếu đang bận thì xong việc sẽ làm ngay.`,
        )}
      </p>
      <form onSubmit={add} className="mt-2 flex flex-wrap gap-2">
        <label className="sr-only" htmlFor={`task-${agent.id}`}>
          {t('Task', 'Công việc')}
        </label>
        <input id={`task-${agent.id}`} value={text} onChange={(e) => setText(e.target.value)} placeholder={t(`What should ${agent.name} do?`, `${agent.name} cần làm gì?`)} className={cx(field, 'min-w-56 flex-1')} />
        <label className="sr-only" htmlFor={`when-${agent.id}`}>
          {t('When', 'Thời gian')}
        </label>
        <input id={`when-${agent.id}`} type="datetime-local" value={when} min={nextHalfHour().slice(0, 10) + 'T00:00'} onChange={(e) => setWhen(e.target.value)} className={field} />
        <button type="submit" disabled={!text.trim() || !when || busy} className={solid}>
          {busy ? t('Scheduling…', 'Đang hẹn giờ…') : t('Schedule', 'Hẹn giờ')}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-error-primary">
          {error}
        </p>
      )}
      {!!items?.length && (
        <ul className="mt-2 divide-y divide-secondary">
          {items.map((x) => (
            <li key={x.id} className="group flex items-center gap-3 py-2.5">
              <span className="w-32 shrink-0 text-sm font-medium text-utility-purple-700 tabular-nums">
                {new Date(x.when ?? '').toLocaleString(localeOf(lang), { weekday: 'short', hour: 'numeric', minute: '2-digit' })}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-primary">{x.text}</span>
              <button
                type="button"
                aria-label={t(`Cancel: ${x.text}`, `Hủy: ${x.text}`)}
                title={t('Take it off the schedule', 'Xóa khỏi lịch hẹn')}
                onClick={() => send('DELETE', { id: x.id }).catch((err: Error) => setError(err.message))}
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-tertiary opacity-0 outline-focus-ring group-hover:opacity-100 hover:bg-white/8 hover:text-error-primary focus-visible:opacity-100 focus-visible:outline-2 [@media(hover:none)]:opacity-100"
              >
                <XClose aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <TeamCalendar agent={agent.id} version={version} onOpenChat={onOpenChat} className="mt-4" />
    </Panel>
  )
}

type Doc = { id: string; name: string; at: string }

/**
 * An agent's documents (lib/docs.mjs; the same Loom: "a file manager, so I can upload documents for them to follow"): he
 * drops or picks files, they go up as any upload does (app/api/upload) and onto this agent's list, and from their next
 * turn the agent is told each one's name and where to read it (lib/brain.mjs). × takes a file off their list; the file
 * stays in the uploads folder. Their Documents tab, a card (Panel) as in his AI Team app (AnhTuan's Loom, 2026-11-26),
 * a tab of its own since AnhTuan in Olivia's chat, 2026-12-01: "need a document tab" (under their Job description before).
 * With `team` it is the Team files card above it (AnhTuan, 2026-12-02: "Upload XLX and everyone can read docs file"): the
 * same list on every agent's tab, kept under "all" (lib/docs.mjs TEAM_FILES), which every agent is told before their own.
 */
export function AgentDocs({ agent, team, className }: { agent: Agent; team?: boolean; className?: string }) {
  const { lang, t } = useT()
  const owner = team ? 'all' : agent.id
  const [docs, setDocs] = useState<Doc[] | null>(null)
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const pick = useRef<HTMLInputElement>(null)
  useEffect(() => {
    fetch(`/api/agents/docs?agent=${owner}`)
      .then((r) => (r.ok ? r.json() : { docs: [] }))
      .then((j) => setDocs(j.docs))
      .catch(() => setDocs([]))
  }, [owner])
  const change = (method: 'POST' | 'DELETE', body: object) =>
    fetch('/api/agents/docs', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agent: owner, ...body }) }).then(async (r) => {
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error ?? (readLang() === 'vi' ? 'chưa lưu được' : 'not saved'))
      setDocs(j.docs)
    })
  const add = async (files: File[]) => {
    setError('')
    for (const f of files) {
      setBusy((b) => b + 1)
      const up = await uploadOne(f)
      if (typeof up === 'string') setError(`${f.name}: ${up}`)
      else await change('POST', { id: up.id, name: f.name }).catch((err: Error) => setError(`${f.name}: ${err.message}`))
      setBusy((b) => b - 1)
    }
  }
  const drop = (e: DragEvent) => {
    setOver(false)
    e.preventDefault()
    void add([...e.dataTransfer.files])
  }
  return (
    <div
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={drop}
      className={cx('flex flex-col gap-3 rounded-xl', className, over && 'outline-2 outline-offset-4 outline-brand')}
    >
      <Panel
        title={
          <>
            {team ? t('Team files', 'Tài liệu chung cả đội') : t('Files', 'Tài liệu')} <span className="font-normal text-tertiary">· {docs?.length ?? 0}</span>
          </>
        }
        action={
          <button type="button" onClick={() => pick.current?.click()} className={cardAction}>
            <Upload01 aria-hidden="true" className="size-3.5" />
            {busy ? t('Adding…', 'Đang thêm…') : t('Add file', 'Thêm tệp')}
          </button>
        }
      >
        <input
          ref={pick}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            void add([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
        <p className="mt-1 text-xs text-tertiary">
          {t(
            `${team ? 'Every agent' : agent.name} reads these before answering you. Drop files here or use Add file. Cover ID, card and account numbers first.`,
            `${team ? 'Mọi agent' : agent.name} đều đọc các tệp này trước khi trả lời anh. Kéo thả tệp vào đây hoặc bấm Thêm tệp. Nhớ che giấy tờ tùy thân, số thẻ và số tài khoản trước khi tải lên.`,
          )}
        </p>
        {error && (
          <p role="alert" className="mt-2 text-sm text-error-primary">
            {error}
          </p>
        )}
        {docs && docs.length === 0 && !busy && (
          <p className="mt-1 py-2 text-sm text-tertiary">{team ? t('No team files yet.', 'Chưa có tài liệu chung nào.') : t(`No files for ${agent.name} yet.`, `Chưa có tệp nào cho ${agent.name}.`)}</p>
        )}
        {!!docs?.length && (
          <ul className="mt-1 divide-y divide-secondary">
            {docs.map((d) => (
              <li key={d.id} className="group flex items-center gap-3 py-2.5">
                <File06 aria-hidden="true" className="size-5 shrink-0 text-fg-quaternary" />
                <a
                  href={`/api/upload?id=${encodeURIComponent(d.id)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate rounded text-sm font-medium text-primary outline-focus-ring hover:underline focus-visible:outline-2"
                >
                  {d.name}
                </a>
                <span className="shrink-0 text-xs text-tertiary">{agoText(d.at, lang)}</span>
                <button
                  type="button"
                  aria-label={team ? t(`Take ${d.name} off the team files`, `Gỡ ${d.name} khỏi tài liệu chung`) : t(`Take ${d.name} off ${agent.name}'s documents`, `Gỡ ${d.name} khỏi tài liệu của ${agent.name}`)}
                  title={t('Take it off this list (the file stays)', 'Gỡ khỏi danh sách (tệp gốc vẫn còn lưu)')}
                  onClick={() => change('DELETE', { id: d.id }).catch((err: Error) => setError(err.message))}
                  className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-tertiary opacity-0 outline-focus-ring group-hover:opacity-100 hover:bg-white/8 hover:text-error-primary focus-visible:opacity-100 focus-visible:outline-2 [@media(hover:none)]:opacity-100"
                >
                  <XClose aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
