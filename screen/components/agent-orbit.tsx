'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Calendar, Check, Hash01, HomeLine, LayoutLeft, PauseCircle, PlayCircle, Plus, Phone, XClose } from '@untitledui/icons'
import { AgentCall } from '@/components/agent-call'
import { AgentDocs, AgentHolding, AgentLinks, AgentOverview, AgentRefresh, AgentSchedule, AgentTools, Panel, cardAction, cardLook } from '@/components/agent-page'
import { AgentQueue } from '@/components/agent-queue'
import { RenameChat } from '@/components/chat-menu'
import { store, useStored } from '@/components/chat-sidebar'
import { DailyUpdate } from '@/components/daily-update'
import { DaySummary } from '@/components/day-summary'
import { Frame, button, quiet } from '@/components/dialogs'
import { Progress, useMinutes, type Usual } from '@/components/fix-card'
import { FOLDER_HEX } from '@/components/group-icon'
import { ChannelFeed, Decisions, RoomHeader, RoomTiles, useRooms, type ChannelLine, type Room } from '@/components/meeting-rooms'
import { NeedsYou } from '@/components/needs-you'
import { Notebooks } from '@/components/notebooks'
import { ReviewList, useReview } from '@/components/review-list'
import { reportFor } from '@/lib/needs-you.mjs'
import { DesignFolder } from '@/components/design-folder'
import { TeamCalendar } from '@/components/team-calendar'
import { Thread } from '@/components/gchat-thread'
import { Face, useWide, type Person } from '@/components/team-orbit'
import { OPEN_DM_MESSAGE, peekOpenDm, takeOpenDm } from '@/lib/open-dm'
import type { Item } from '@/components/todo-column'
import { AGENTS, DEVELOPERS, EFFORTS, GO_ROUND, MODELS, emmaAsk, emmaKey, inOrder, taskAsk, taskOwner } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { faceLoaded, retryFace } from '@/lib/face.mjs'
import { ORBIT_FRAME, SEEN_KEY, TOLD_KEY, inTab, toRow, type Lang, type ToRow, type ToTab } from '@/lib/frame'
import {
  agentAbout,
  agentDuties,
  agentNever,
  agentReads,
  agentReportsTo,
  agentRole,
  agoText,
  chatDayLabel,
  localeOf,
  readLang,
  subDueText,
  useT,
} from '@/lib/i18n'
import { minutesOver, minutesSince, usualRange } from '@/lib/proposal.mjs'
import { splitLong, stripInline } from '@/lib/strip.mjs'
import { chatDays, oneLine } from '@/lib/team-calendar.mjs'
import { send, type ChatItem, type Group } from '@/lib/use-library'

export type Agent = (typeof AGENTS)[number]

/** Relative time in the UI language as it is now (lib/i18n-text.mjs agoText). */
const ago = (iso: string) => agoText(iso, readLang())

/** Each agent's colour, one of Figma's folder colours (group-icon.tsx); their avatar is drawn on the same one. */
const LOOK: Record<string, string> = {
  sophia: FOLDER_HEX.lavender,
  lucas: FOLDER_HEX.sky,
  leo: FOLDER_HEX.sage,
  luke: FOLDER_HEX.peach,
  mike: FOLDER_HEX.slate,
  emma: FOLDER_HEX.pink,
  olivia: FOLDER_HEX.yellow,
  jack: FOLDER_HEX.peach,
  ava: FOLDER_HEX.violet,
  noah: FOLDER_HEX.slate,
  // all eight folder colours were taken; sage, as ivy is green. It shows on her until she has a face, and Leo's face covers his
  ivy: FOLDER_HEX.sage,
  // WordPress's blue, Lucas's sky: his letter shows on it until his face (2026-12-02) loads, and Lucas's face covers his
  felix: FOLDER_HEX.sky,
}

/**
 * Each agent's face, a 3D cartoon avatar in public/agents (AnhTuan's Loom, 2026-10-28); their first letter on their colour
 * shows while it loads, and stays when it fails twice (lib/face.mjs).
 */
export function Mark({ agent, className, state }: { agent: Agent; className: string; state?: 'listening' | 'speaking' }) {
  return (
    <span
      aria-hidden="true"
      data-state={state} // breathes like the chat page's avatar while listening or speaking (globals.css hgm-avatar)
      style={{ background: LOOK[agent.id] }}
      className={cx('@container relative flex items-center justify-center rounded-full font-semibold text-black/70', className)}
    >
      <span className="text-[45cqw] leading-none">{agent.name[0]}</span>
      {/* the letter shows until the face has loaded (faceLoaded), and for good when it fails; keyed, so one agent's face
          never stands in for the next's */}
      <img
        key={agent.id}
        ref={faceLoaded}
        src={`/agents/${agent.id}.webp`}
        alt=""
        onLoad={(e) => faceLoaded(e.currentTarget)}
        onError={retryFace}
        className="invisible absolute inset-0 size-full rounded-full bg-inherit object-cover data-loaded:visible"
      />
    </span>
  )
}

/** A line between two places on the chart, no dots at its ends (AnhTuan's Loom, 2026-10-28: "I don't like the dot"). */
function Link({ className }: { className: string }) {
  return <span aria-hidden="true" className={cx('w-px shrink-0 bg-white/20', className)} />
}

const SELECT =
  'h-8 rounded-lg bg-primary px-2.5 text-sm text-primary shadow-xs ring-1 ring-primary ring-inset outline-hidden focus:ring-2 focus:ring-brand'

/**
 * The model the agent runs on and how hard it thinks, his picks (AnhTuan's Looms, 2026-11-05): saved to models.json through
 * app/api/agents/model, used from their next turn with no restart (lib/agents.mjs modelFor, effortFor). Shows
 * settings.json's model and Default thinking until the server answers.
 */
function ModelPick({ agent }: { agent: Agent }) {
  const { t } = useT()
  const [picks, setPicks] = useState({ model: agent.model, effort: '' })
  const [error, setError] = useState('')
  useEffect(() => {
    fetch('/api/agents/model')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setPicks((p) => ({ model: j.models?.[agent.id] ?? p.model, effort: j.efforts?.[agent.id] ?? p.effort })))
      .catch(() => {})
  }, [agent.id])
  const pick = async (key: 'model' | 'effort', next: string) => {
    const was = picks
    setPicks({ ...picks, [key]: next })
    setError('')
    const r = await fetch('/api/agents/model', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ agent: agent.id, [key]: next }),
    }).catch(() => null)
    if (!r?.ok) {
      setPicks(was)
      setError(readLang() === 'vi' ? 'Chưa lưu được, thử lại nhé' : 'Not saved, try again')
    }
  }
  return (
    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-tertiary">
      {/* each label stays with its menu when a phone wraps the row */}
      <span className="flex items-center gap-2">
        <label htmlFor={`model-${agent.id}`}>{t('Model', 'Mô hình')}</label>
        <select id={`model-${agent.id}`} value={picks.model} onChange={(e) => pick('model', e.target.value)} className={SELECT}>
          {MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </span>
      <span className="flex items-center gap-2">
        <label htmlFor={`effort-${agent.id}`}>{t('Thinking', 'Suy nghĩ')}</label>
        <select id={`effort-${agent.id}`} value={picks.effort} onChange={(e) => pick('effort', e.target.value)} className={SELECT}>
          <option value="">{t('Default', 'Mặc định')}</option>
          {EFFORTS.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label}
            </option>
          ))}
        </select>
      </span>
      <span role="status" className={error ? 'text-error-primary' : ''}>
        {error || t('From their next turn', 'Áp dụng từ lượt trả lời tiếp theo')}
      </span>
    </p>
  )
}

/** The agent's job description (lib/agents.mjs): the same lines the agent is told. */
function Duties({ agent }: { agent: Agent }) {
  const { lang, t } = useT()
  const reads = agentReads(agent.id, agent.reads, lang)
  const never = agentNever(agent.id, agent.never, lang)
  return (
    <>
      <p className="mt-2 text-xs text-tertiary">
        {t('Reports to', 'Báo cáo cho')} {agentReportsTo(agent.reportsTo, lang)}
      </p>
      <ul className="mt-1.5 list-disc space-y-1 pl-5">
        {agentDuties(agent.id, agent.duties, lang).map((d: string) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-tertiary">
        {t('Reads', 'Được đọc')} {reads.join(', ')}. {t('Never', 'Không bao giờ')}{' '}
        {never.map((n: string) => n[0].toLowerCase() + n.slice(1)).join(' ')}
      </p>
    </>
  )
}

/** Their job description, folded, with their Model and Thinking, in the team list (a phone's, which has no agent page). */
function Job({ agent, className }: { agent: Agent; className?: string }) {
  const { t } = useT()
  return (
    <details className={cx('group text-sm text-secondary', className)}>
      <summary className="cursor-pointer rounded text-xs font-semibold text-tertiary outline-focus-ring hover:text-secondary focus-visible:outline-2">
        {t('Job description', 'Mô tả công việc')}
      </summary>
      <ModelPick agent={agent} />
      <Duties agent={agent} />
    </details>
  )
}

/**
 * Their Job description tab (AnhTuan in Olivia's chat, 2026-12-01): who they are, their Model and Thinking above the
 * lines (AnhTuan's Loom, 2026-11-26: "set this 5.5 Max model outside the job description") and the lines they are told,
 * open. Their Documents followed it until they got a tab of their own the same day ("need a document tab"). It sat
 * folded atop their page's right column from 2026-11-26, open there from his Loom of 2026-11-11.
 */
function JobPanel({ agent }: { agent: Agent }) {
  const { lang, t } = useT()
  return (
    <Panel title={t('Job description', 'Mô tả công việc')}>
      <p className="mt-1 text-sm text-secondary">{agentAbout(agent.id, agent.about, lang)}</p>
      <ModelPick agent={agent} />
      <div className="text-sm text-secondary">
        <Duties agent={agent} />
      </div>
    </Panel>
  )
}

/** An agent's chats in this group, newest joined first (a new chat joins at the top). */
const chatsOf = (a: Agent, chats: ChatItem[]) => chats.filter((c) => c.agent === a.id)
const newChat = (a: Agent, group: Group) => `/?group=${group.id}&agent=${a.id}`
/** What Summarize on the Team channel asks Sophia, word for word. */
const SUMMARIZE = 'Summarize the Team channel since this morning: the few things that need me, what was done, and the noise'

/** Where a line's work stands (lib/agent-status.mjs workStatus); '' for none of these. */
type State = 'needs' | 'working' | 'done' | ''
/** One line of an agent's to-do: tapping it asks that agent about it in their chat. */
// `open`: a chat to show instead of asking (the work already done on it), `mine` when it is the agent's own chat; `at`
// for the New badge.
// `gid`: an Asana task's, so his tick on it also ticks it done in Asana. `key` is lib/dismissed.mjs's. `of`: the chat a
// report came from, whose state is the line's.
type Todo = {
  key: string
  title: string
  sub: string
  late?: boolean
  ask: string
  open?: string
  mine?: boolean
  at?: string
  gid?: string
  status?: State
  of?: { agent: string; chat: string }
  // a code change handed to them: when he ran it, minutes it took once done, how long it usually takes (lib/estimate.mjs)
  ran?: string
  took?: number
  usual?: Usual
  more?: string // a report's whole text, folded under Details; its `sub` is one line
  // for its row in the table (TaskTable): its website (lib/sites.mjs) or Asana project, who handed it ('me' for him or an
  // agent id), and for a code change its job's plan and PR (lib/work.mjs agentJobs)
  site?: Site
  by?: string
  kind?: 'fix' | 'emma'
  plan?: string[]
  pr?: string
  proposal?: string // a code change's card id: its Run in the details popup taps that card (fix-run)
}
type Site = { name: string; domain: string }

/** An agent's list; `writing` while Olivia writes new ideas (the page asks again), `note` a line under the heading. */
type TodoList = { items: Todo[]; writing?: boolean; note?: string; reports?: Todo[]; handed?: Todo[] }
type Jobs = {
  handed: {
    key: string
    kind: 'fix' | 'emma'
    title: string
    sub: string
    at: string
    from: string
    chat?: string
    ask?: string
    status?: State
    ran?: string
    took?: number
    usual?: Usual
    by: string
    site?: Site
    plan?: string[]
    pr?: string
    proposal?: string
  }[]
  worked: Record<string, string>
  workChat: string
  status: Record<string, State>
}

/**
 * A line's one status (AnhTuan's Loom, 2026-10-28, "Drag and Drop To-Do List Confusion": "I don't know he finishes or
 * not"): yellow when it needs his Run, Send or Push live, blue while the agent works it, grey once merged or sent.
 */
const PILL = {
  needs: { label: { en: 'Needs you', vi: 'Cần anh' }, className: 'bg-utility-yellow-50 text-utility-yellow-700 ring-utility-yellow-200', dot: 'bg-utility-yellow-500' },
  working: { label: { en: 'Working', vi: 'Đang làm' }, className: 'bg-utility-blue-50 text-utility-blue-700 ring-utility-blue-200', dot: 'bg-utility-blue-500 motion-safe:animate-pulse' },
  done: { label: { en: 'Done', vi: 'Xong' }, className: 'bg-secondary text-tertiary ring-secondary', dot: '' },
} as const
function Pill({ state }: { state: State }) {
  const { lang } = useT()
  if (!state) return null
  const p = PILL[state]
  return (
    <span className={cx('flex w-fit shrink-0 items-center gap-1 rounded-full px-1.5 py-px text-[11px] font-semibold whitespace-nowrap ring-1 ring-inset', p.className)}>
      {p.dot ? <span aria-hidden="true" className={cx('size-1.5 rounded-full', p.dot)} /> : <Check aria-hidden="true" className="size-3" />}
      {p.label[lang]}
    </span>
  )
}
/** A website as Untitled UI's tables show a company: its icon, name and domain (lib/sites.mjs); an Asana project has no domain. */
export function SiteCell({ site }: { site?: Site }) {
  const [broken, setBroken] = useState(false)
  if (!site?.name) return <span className="text-sm text-quaternary">—</span>
  return (
    <span className="flex min-w-0 items-center gap-3">
      {site.domain && !broken ? (
        <img
          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(site.domain)}&sz=64`}
          alt=""
          onError={() => setBroken(true)}
          className="size-8 shrink-0 rounded-full bg-white object-contain p-1.5 ring-1 ring-secondary"
        />
      ) : (
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tertiary text-xs font-semibold text-secondary">
          {site.name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-primary">{site.name}</span>
        {site.domain && <span className="block truncate text-sm text-tertiary">{site.domain}</span>}
      </span>
    </span>
  )
}

/**
 * A code change's progress in its row (AnhTuan, 2026-10-30: how long someone will work on it): while its job runs, the
 * same bar as in the chat, by the minutes since his Run (useMinutes); once it ended, a full bar with what it took.
 */
function JobProgress({ t: item, state }: { t: Todo; state: State }) {
  const { t } = useT()
  if (item.took)
    return (
      <div className="w-36 max-w-full py-1">
        <div className="h-2 rounded-md bg-fg-brand-primary" />
        <p className="mt-1.5 text-xs font-medium text-tertiary">{t(`Took ${item.took} min`, `Xong trong ${item.took} phút`)}</p>
      </div>
    )
  if (state === 'working' && item.ran) return <Progress run={{ since: item.ran, usual: item.usual }} className="w-36" />
  if (item.kind === 'fix' && !item.ran) return <span className="text-xs text-tertiary">{t('Waits for your Run', 'Chờ anh bấm Chạy')}</span>
  return <span className="text-sm text-quaternary @max-[40rem]:hidden">—</span>
}

/**
 * A row's details (AnhTuan's Loom, 2026-10-31): a double-click or Enter on it opens them. For a code change, the numbered
 * plan its job opened with (lib/sites.mjs planOf), where it stands, its PR, and the minutes it took against how long that
 * developer's jobs usually take (lib/estimate.mjs).
 */
function JobDialog({ t: item, state, by, name, onAsk, onClose }: { t: Todo; state: State; by: ReactNode; name: string; onAsk: () => void; onClose: () => void }) {
  const { lang, t } = useT()
  const so = useMinutes(item.ran ?? '')
  const [phase, setPhase] = useState<'ready' | 'starting'>('ready')
  const [started, setStarted] = useState<{ at: string; waiting: boolean } | null>(null)
  const [error, setError] = useState('')
  // Run here taps the same card as its chat's Run (components/fix-card.tsx FixCard): one card, started once
  const canRun = item.kind === 'fix' && !item.ran && !started && Boolean(item.proposal && item.open)
  const runCard = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur()
    setPhase('starting')
    setError('')
    try {
      const r = await fetch('/api/fix-run', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat: item.open, proposal: item.proposal }),
      })
      const j = await r.json()
      if (r.ok || j.ran) setStarted({ at: j.ran, waiting: Boolean(j.waiting) })
      else setError(j.error ?? (readLang() === 'vi' ? 'Chưa bắt đầu được.' : 'Not started.'))
    } catch {
      setError(readLang() === 'vi' ? 'Không kết nối được máy chủ. Chưa bắt đầu.' : 'Could not reach the server. Not started.')
    }
    setPhase('ready')
  }
  const running = state === 'working' && Boolean(item.ran)
  const minutes = item.took ?? (running ? so : 0)
  const over = minutesOver(minutes, item.usual)
  const where = started
    ? started.waiting
      ? t('Starts when this reply ends.', 'Sẽ bắt đầu ngay khi câu trả lời này kết thúc.')
      : t(
          `Started ${new Date(Date.parse(started.at)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. It branches, checks and opens a PR; it never merges.`,
          `Đã bắt đầu lúc ${new Date(Date.parse(started.at)).toLocaleTimeString(localeOf(lang), { hour: 'numeric', minute: '2-digit' })}. Hệ thống sẽ tạo nhánh, kiểm tra và mở PR; không bao giờ tự merge.`,
        )
    : state === 'done'
      ? t('Done.', 'Đã xong.')
      : running
        ? t('Working on it now.', 'Đang xử lý.')
        : item.took
          ? item.pr
            ? t('Its job finished; the PR waits for your Push live.', 'Tác vụ đã xong; PR đang chờ anh Đẩy lên bản chính.')
            : t('Its job finished.', 'Tác vụ đã xong.')
          : item.kind === 'fix'
            ? canRun
              ? t('Not started: tap Run here or on its card.', 'Chưa chạy: bấm Chạy tại đây hoặc trên thẻ.')
              : t('Not started: it waits for your Run on its card.', 'Chưa chạy: đang chờ anh bấm Chạy trên thẻ.')
            : t('Not started.', 'Chưa bắt đầu.')
  return (
    <Frame title={item.title} onClose={onClose} className="max-w-140">
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-tertiary">
        <Pill state={state} />
        {item.site?.name && <span>{[item.site.name, item.site.domain].filter(Boolean).join(' · ')}</span>}
        {by}
      </div>
      {item.sub && <p className="mt-3 max-h-32 overflow-y-auto text-sm whitespace-pre-wrap text-secondary">{subDueText(item.sub, lang)}</p>}
      <h3 className="mt-5 text-sm font-semibold text-primary">{t('Plan', 'Kế hoạch')}</h3>
      {item.plan?.length ? (
        <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm text-secondary marker:text-tertiary">
          {item.plan.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      ) : (
        <p className="mt-1 text-sm text-tertiary">
          {item.kind !== 'fix'
            ? t('No code change job on this line.', 'Dòng này không có tác vụ sửa code.')
            : item.ran
              ? t('Its job has not written a plan.', 'Tác vụ chưa ghi kế hoạch.')
              : t('Its job writes one when you tap Run.', 'Tác vụ sẽ lập kế hoạch khi anh bấm Chạy.')}
        </p>
      )}
      <h3 className="mt-5 text-sm font-semibold text-primary">{t('Progress', 'Tiến độ')}</h3>
      <p className="mt-1 text-sm text-secondary">{where}</p>
      {running && <Progress run={{ since: item.ran ?? '', usual: item.usual }} className="w-full" />}
      {minutes > 0 && (
        <p className={cx('mt-1 text-sm tabular-nums', over ? 'text-warning-primary' : 'text-tertiary')}>
          {item.took ? t(`Took ${item.took} min`, `Mất ${item.took} phút`) : t(`${so} min so far`, `Đã chạy ${so} phút`)}
          {item.usual
            ? lang === 'vi'
              ? `, thường mất ${usualRange(item.usual)}${over ? `: quá ${over} phút` : ''}`
              : `, usually ${usualRange(item.usual)}${over ? `: ${over} min over` : ''}`
            : t(', no usual time yet (fewer than 3 past jobs)', ', chưa có thời gian trung bình (dưới 3 tác vụ trước đó)')}
        </p>
      )}
      {item.pr && (
        <a href={item.pr} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-semibold text-brand-secondary underline underline-offset-2">
          {t(`PR #${item.pr.split('/').pop()} on GitHub`, `PR #${item.pr.split('/').pop()} trên GitHub`)}
        </a>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-error-primary">
          {error}
        </p>
      )}
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={onClose} className={quiet}>
          {t('Close', 'Đóng')}
        </button>
        {canRun && (
          <button
            type="button"
            onClick={runCard}
            disabled={phase === 'starting'}
            className={cx(button, 'bg-brand-solid text-primary_on-brand shadow-xs hover:bg-brand-solid_hover')}
          >
            {phase === 'starting' ? t('Starting…', 'Đang bắt đầu…') : t('Run', 'Chạy')}
          </button>
        )}
        <button type="button" onClick={onAsk} className={cx(button, 'bg-brand-solid text-primary_on-brand hover:bg-brand-solid_hover')}>
          {item.open ? t('Open its chat', 'Mở đoạn chat') : t(`Ask ${name}`, `Hỏi ${name}`)}
        </button>
      </div>
    </Frame>
  )
}

// The lines that need him first and done ones last, each kept in the order it came (his, lib/order.mjs); he reorders a
// line only among those of its own rank.
const RANK: Record<State, number> = { needs: 0, working: 1, '': 1, done: 2 }
/** The lists he can reorder, and what a dragged line carries (its own type, so no other drop zone takes it). */
type Section = 'handed' | 'items'
const LINE_DRAG = 'application/x-hgm-line'

/**
 * One list under the orbit, in RANK order, its done lines dimmed at the bottom with all but 3 folded away (AnhTuan's
 * Loom: "if we finish can we ... dim it"). `row` draws a line as its <li>, with its place among the open ones (1, 2, 3)
 * or 0 for a done one.
 */
function Lines<T>({ rows, stateOf, row }: { rows: T[]; stateOf: (x: T) => State; row: (x: T, n: number) => ReactNode }) {
  const { t } = useT()
  const open = rows.filter((x) => stateOf(x) !== 'done').sort((a, b) => RANK[stateOf(a)] - RANK[stateOf(b)])
  const done = rows.filter((x) => stateOf(x) === 'done')
  return (
    <ul className="mt-2 flex flex-col gap-0.5">
      {open.map((x, i) => row(x, i + 1))}
      {done.slice(0, 3).map((x) => row(x, 0))}
      {done.length > 3 && (
        <li>
          <details>
            <summary className="cursor-pointer rounded px-2 py-1.5 text-xs font-semibold text-tertiary outline-focus-ring hover:text-secondary focus-visible:outline-2">
              {t(`${done.length - 3} more done`, `Xem thêm ${done.length - 3} việc đã xong`)}
            </summary>
            <ul className="flex flex-col gap-0.5">{done.slice(3).map((x) => row(x, 0))}</ul>
          </details>
        </li>
      )}
    </ul>
  )
}
type Report = { id: string; at: string; agent: string; chat: string; asked: string; said: string; replies?: string[] }
type AsanaTask = { gid: string; name: string; due: string; url: string; projects: string[] }
type Idea = { title: string; why: string }
type InboxItem = { space: string; where: string; from: string; when: string; what: string; next: string; owner: string }
type Waiting = { space: string; name: string; waiting: { text: string; time: string }[] }

const day = (due: string) => new Date(due.length === 10 ? `${due}T12:00` : due).toLocaleDateString(localeOf(readLang()), { month: 'short', day: 'numeric' })

/** His open Asana tasks with when each is due, late first (app/api/asana/tasks groups them). */
async function asanaTasks() {
  const r = await fetch('/api/asana/tasks')
  const j = await r.json()
  if (!r.ok) throw new Error(j.error ?? (readLang() === 'vi' ? 'Không tải được Asana.' : 'Could not load Asana.'))
  const when = (late: boolean, label: (t: AsanaTask) => string) => (t: AsanaTask) => ({ t, late, sub: label(t) })
  return [
    ...j.groups.overdue.map(when(true, (t) => `Late, due ${day(t.due)}`)),
    ...j.groups.today.map(when(false, () => 'Due today')),
    ...j.groups.upcoming.map(when(false, (t) => `Due ${day(t.due)}`)),
    ...j.groups.none.map(when(false, () => 'No due date')),
  ] as { t: AsanaTask; late: boolean; sub: string }[]
}

/**
 * What an agent has on their list, from the data their job reads (AnhTuan's Looms, 2026-10-27): Sophia his late and
 * due-today Asana tasks; each developer his web tasks in Asana, split by lib/agents.mjs taskOwner ("Lucas and Leo should
 * do my work"); Emma what still needs someone in the client and team spaces (lib/emma.mjs, she reads them all
 * the time) and the TEAM people waiting on him; Olivia, a developer for the hub, her hub tasks and then her ideas for the
 * portal (lib/ideas.mjs, `fresh` for new ones); Cooper, Lucy and Noah nothing yet. Tapping a line asks that agent about it in their chat.
 */
async function todoFor(id: string, fresh = false): Promise<TodoList> {
  const list = await todoOf(id, fresh)
  // lines he ticked or removed stay away (lib/dismissed.mjs); the server already leaves them out of Emma's own list. The
  // rest come in the order he dragged them into (lib/order.mjs).
  const [goneKeys, order] = await Promise.all([
    fetch('/api/todo/dismiss').then((r) => (r.ok ? r.json() : { keys: [] })).then((j) => j.keys).catch(() => []),
    fetch('/api/todo/order').then((r) => (r.ok ? r.json() : { order: {} })).then((j) => j.order[id] ?? []).catch(() => []),
  ])
  const gone = new Set<string>(goneKeys)
  const keep = (l?: Todo[]) => l?.filter((t) => !gone.has(t.key))
  const placed = (l?: Todo[]): Todo[] | undefined => l && inOrder(keep(l), order)
  return { ...list, items: placed(list.items) ?? [], handed: placed(list.handed), reports: keep(list.reports) }
}

async function todoOf(id: string, fresh: boolean): Promise<TodoList> {
  if (id === 'sophia' || DEVELOPERS.includes(id)) {
    // Sophia also has the team's reports (lib/reports.mjs): every job they finish ends up with her.
    const reports: Report[] =
      id === 'sophia' ? await fetch('/api/agents/reports').then((r) => (r.ok ? r.json() : { reports: [] })).then((j) => j.reports) : []
    // The developers also have what was handed to them from any chat, and what they worked on themselves (lib/work.mjs).
    const jobs: Jobs | null = id === 'sophia' ? null : await fetch(`/api/agents/jobs?agent=${id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    const name = AGENTS.find((a) => a.id === id)?.name ?? id
    const tasks = (await asanaTasks()).filter(({ t, sub }) =>
      id === 'sophia' ? sub.startsWith('Late') || sub === 'Due today' : taskOwner(t) === id,
    )
    const ideas = id === 'olivia' ? await ideasOf(fresh) : null
    return {
      ...ideas,
      items: tasks.map(({ t, late, sub }): Todo => {
        const worked = jobs?.worked[t.gid]
        return {
          key: `asana:${t.gid}`,
          gid: t.gid,
          title: t.name,
          sub: worked ? `${sub} · ${name} worked on it ${ago(worked)}` : sub,
          site: t.projects[0] ? { name: t.projects[0], domain: '' } : undefined,
          by: 'me',
          late,
          status: jobs?.status[`asana:${t.gid}`],
          ask:
            id === 'sophia'
              ? `About my Asana task "${t.name}" (${t.url}): what is it, what is left, and what should I do next?`
              : taskAsk(t),
          // worked on already: open that work instead of asking again (AnhTuan's Loom: "I should know what he did")
          ...(worked && jobs?.workChat && { open: jobs.workChat, mine: true }),
        }
      }).concat(ideas?.items ?? []),
      // its status says what "Waiting for your Run" and "Started" said (AnhTuan's Loom, 2026-10-28)
      // who handed it shows as a face in its row, so its line is the ask alone
      handed: (jobs?.handed ?? []).map((j) => ({
        key: j.key,
        title: j.title,
        sub: j.sub,
        ask: j.ask ?? '',
        at: j.at,
        status: j.status,
        ran: j.ran,
        took: j.took,
        usual: j.usual,
        kind: j.kind,
        by: j.by,
        site: j.site,
        plan: j.plan,
        pr: j.pr,
        proposal: j.proposal,
        ...(j.chat && { open: j.chat, mine: j.from === name }),
      })),
      reports: reports.map((r) => {
        const name = AGENTS.find((a) => a.id === r.agent)?.name ?? r.agent
        return {
          key: `report:${r.id}`,
          title: `${name} · ${ago(r.at)}`,
          sub: oneLine(r.said),
          more: r.asked ? `On "${r.asked}":\n${r.said}` : r.said,
          ask: `About ${name}'s report from ${r.at}${r.asked ? ` on "${r.asked}"` : ''}: ${r.said.slice(0, 600)} What does it mean for me, and what is next?`,
          ...(r.chat && { of: { agent: r.agent, chat: r.chat } }),
        }
      }),
    }
  }
  if (id === 'emma') {
    // What she found in the client and team spaces (lib/emma.mjs), then the TEAM people waiting she has not listed.
    // and where each item she took on her own stands (lib/work.mjs)
    const [inbox, team, jobs] = await Promise.all([
      fetch(`/api/agents/emma${fresh ? '?fresh=1' : ''}`).then((r) => r.json()),
      fetch('/api/gchat/team').then((r) => (r.ok ? r.json() : { people: [] })),
      fetch('/api/agents/jobs?agent=emma').then((r) => (r.ok ? (r.json() as Promise<Jobs>) : null)).catch(() => null),
    ])
    const listed = new Set((inbox.items as InboxItem[]).map((i) => i.space))
    return {
      writing: inbox.working,
      note: inbox.working
        ? 'Emma is reading new messages. This takes a few minutes.'
        : inbox.error || (inbox.checked ? `Emma checked ${ago(inbox.checked)}. She looks again when a client or team space moves.` : 'Emma has not read Chat yet.'),
      items: [
        ...(inbox.items as InboxItem[]).map((i) => ({
          key: emmaKey(i),
          title: [i.from, i.where].filter(Boolean).join(' · ') || 'Someone',
          sub: `${i.what}${i.next ? ` Next: ${i.next}` : ''}${i.owner !== 'AnhTuan' ? ` (${i.owner})` : ''}`,
          late: i.owner === 'AnhTuan',
          ask: emmaAsk(i),
          status: jobs?.status[emmaKey(i)],
          by: 'emma',
        })),
        ...(team.people as Waiting[])
          .filter((p) => p.waiting.length && !listed.has(p.space))
          .map((p) => ({
            key: `team:${p.space}`,
            title: p.name,
            sub: p.waiting.at(-1)?.text ?? '',
            by: 'emma',
            ask: `Read my Google Chat direct message with ${p.name} (${p.space}). What do they need from me, and what should I do? If a reply would help, draft it for me to send.`,
          })),
      ],
    }
  }
  // the designers have no list of their own yet: their work comes from Sophia's handoffs and his asks
  return { items: [] }
}

/** Olivia's ideas for the portal (lib/ideas.mjs), `fresh` for new ones; under her hub tasks on her list. */
async function ideasOf(fresh: boolean): Promise<TodoList> {
  const r = await fetch(`/api/agents/ideas${fresh ? '?fresh=1' : ''}`)
  const j: { ideas: Idea[]; at: string | null; writing: boolean; error: string } = await r.json()
  if (!r.ok) throw new Error(readLang() === 'vi' ? 'Không tải được danh sách ý tưởng.' : 'Could not load the ideas.')
  return {
    writing: j.writing,
    note: j.writing ? 'Olivia is writing new ideas. This takes a minute or two.' : j.error || (j.at ? `Written ${ago(j.at)}` : ''),
    items: j.ideas.map((i) => ({
      key: `idea:${i.title}`,
      title: i.title,
      sub: i.why,
      by: 'olivia',
      ask: `Tell me more about your portal idea "${i.title}" (${i.why}): how would it work for clients, what would it take, and who would build it?`,
    })),
  }
}

/** What a busy agent is at work on (lib/brain.mjs doingOf): what, why, since when, and the chat it runs in, if any. */
export type Doing = { what: string; why: string; since: string; chat: { id: string; title: string } | null }
/** lib/agent-status.mjs: what each agent has for him, and where each of their chats stands. */
type Status = { busy: boolean; review: number; waiting: number; latest: string; chats: Record<string, State>; queued: number; why: string; doing: Doing | null }
/** "<what> · <why> · N min", on a working face's hover and their page's Working now line (AnhTuan's Loom, 2026-11-11). */
const doingLine = (d: Doing, now: number, lang: Lang) =>
  [d.what, d.why, d.since && `${minutesSince(d.since, now)} ${lang === 'vi' ? 'phút' : 'min'}`].filter(Boolean).join(' · ')

/** Translate todo list status notes generated by todoOf / ideasOf. */
function todoNoteText(note: string, lang: Lang) {
  if (!note || lang !== 'vi') return note
  if (note === 'Emma is reading new messages. This takes a few minutes.') return 'Emma đang đọc tin nhắn mới. Việc này mất vài phút.'
  if (note === 'Emma has not read Chat yet.') return 'Emma chưa đọc Google Chat.'
  if (note === 'Olivia is writing new ideas. This takes a minute or two.') return 'Olivia đang viết thêm ý tưởng mới. Việc này mất một hoặc hai phút.'
  const emmaChecked = /^Emma checked (.+?)\. She looks again when a client or team space moves\.$/.exec(note)
  if (emmaChecked) return `Emma đã kiểm tra ${emmaChecked[1]}. Cô ấy sẽ xem lại khi phòng khách hàng hoặc nhóm có tin mới.`
  const written = /^Written (.+)$/.exec(note)
  if (written) return `Viết ${written[1]}`
  return note
}

/**
 * The dot on an agent, the most urgent that applies (AnhTuan's Loom, 2026-10-28, "Using Color Icons for Status
 * Reviews"): red waits for his review (a card to Run or Send), yellow is messages Emma found for him to answer, blue with
 * a number what waits on their To-do list (components/agent-queue.tsx), green a reply he has not seen, blue at work
 * now. Red, yellow and the To-do list carry their count.
 */
const DOTS = [
  { key: 'review', color: 'bg-error-solid', label: { en: 'Waiting for your review', vi: 'Chờ anh duyệt' } },
  { key: 'waiting', color: 'bg-warning-solid', label: { en: 'Messages waiting on you', vi: 'Tin nhắn chờ anh' } },
  { key: 'new', color: 'bg-success-solid', label: { en: 'New reply', vi: 'Phản hồi mới' } },
  { key: 'busy', color: 'bg-fg-brand-primary', label: { en: 'Working', vi: 'Đang làm' } },
  { key: 'queued', color: 'bg-fg-brand-primary', label: { en: 'On their To-do list', vi: 'Trong việc cần làm' } },
] as const

// When he last opened each agent here, this browser's own: a reply after it is new. The first visit starts from now, so
// replies from before the dots existed do not all light up.
function readSeen(): Record<string, string> {
  try {
    const kept = localStorage.getItem(SEEN_KEY)
    if (kept) return JSON.parse(kept)
    const now = new Date().toISOString()
    const fresh = Object.fromEntries(AGENTS.map((a) => [a.id, now]))
    localStorage.setItem(SEEN_KEY, JSON.stringify(fresh))
    return fresh
  } catch {
    return {}
  }
}

// The last report Sophia has told him about here (this browser's own); the first visit starts from now, so the reports
// from before this existed do not all come up.
function readTold() {
  const now = new Date().toISOString()
  try {
    const kept = localStorage.getItem(TOLD_KEY)
    if (kept) return kept
    localStorage.setItem(TOLD_KEY, now)
  } catch {}
  return now
}
// The room, or the agent and their chat, open in this tab (sessionStorage), so a reload opens it again rather than Sophia
// (AnhTuan's Loom, 2026-10-31 8:53 AM: the page went blank and came back on Sophia, out of the Whole team room).
const OPEN_KEY = 'hgm-ai-open'
function readOpen(): { room?: string; agent?: string; chat?: string; channel?: boolean } {
  try {
    return JSON.parse(sessionStorage.getItem(OPEN_KEY) ?? '{}')
  } catch {
    return {}
  }
}
// With a room open, or an agent's chat beside the team calendar or a DM, he widens the chat by dragging its left edge
// (AnhTuan's Loom, 2026-10-31). The middle is the page's give and keeps CHART_MIN. Widths stay in this browser, as the
// sidebar's do; unset, the page's own.
const CHAT_W = { key: 'hgm-ai-chat-width', min: 384, max: 1100 }
const CHART_MIN = 360
// The open agent's chats in a sidebar on the left of their chat, as Claude lists its own (AnhTuan's screenshots,
// 2026-11-11: "I want to see chat history, can we do claude style, the side bar will be a part of second column of the
// screen"); its button in the chat's header hides or shows it, '1' or '0' in this browser, shown at first.
const CHATS_KEY = 'hgm-ai-chats'
// An open agent's screen is one tab at a time, picked at its top (AnhTuan in Olivia's chat, 2026-12-01: "tab up top:
// Conversation with job queue, Job description, calendar, summary of what they holding, what link should I know"), in
// place of their page, their chat and their right column side by side (2026-11-10 to 2026-11-30). His last pick stays in
// this browser for every agent; Conversation unset, and every Open chat lands there (show). Documents and Tools came the
// same day ("need a document tab", "add different tabs for each agent ... documents, tools they use"), and Sophia's
// Daily update, off the Summary page ("this should be in Sophia tab now"). Her Team summary is that page's table, since
// its tab left the tab row (AnhTuan's Loom, 2026-12-02). To-do is their To-do list whole, which their Conversation tab
// shows beside the chat (AnhTuan's Loom "Thêm To-Do List cho Lucas", 2026-12-04; components/agent-queue.tsx).
const TAB_KEY = 'hgm-agent-tab'
const TABS = [
  { id: 'conversation', label: { en: 'Conversation', vi: 'Trò chuyện' } },
  { id: 'todo', label: { en: 'To-do', vi: 'Việc cần làm' } },
  { id: 'job', label: { en: 'Job description', vi: 'Mô tả công việc' } },
  { id: 'documents', label: { en: 'Documents', vi: 'Tài liệu' } },
  { id: 'tools', label: { en: 'Tools', vi: 'Công cụ' } },
  { id: 'calendar', label: { en: 'Calendar', vi: 'Lịch trình' } },
  { id: 'summary', label: { en: 'Summary', vi: 'Tổng quan' } },
  { id: 'team', label: { en: 'Team summary', vi: 'Tổng kết đội' } },
  { id: 'daily', label: { en: 'Daily update', vi: 'Cập nhật ngày' } },
  { id: 'links', label: { en: 'Links', vi: 'Liên kết' } },
] as const
type Tab = (typeof TABS)[number]['id']
/** A tab only one agent's screen has; on anyone else's, his pick of it shows Conversation and stays kept. */
const ONLY: Partial<Record<Tab, string>> = { team: 'sophia', daily: 'sophia' }
const tabsOf = (agent: string) => TABS.filter((t) => (ONLY[t.id] ?? agent) === agent)
const toChat = () => store(TAB_KEY, 'conversation')
const TEAM_ORDER = 'hgm-team-order'
const AGENT_DRAG = 'application/x-hgm-agent'
// A row of the left menu, as the app's sidebar draws one (components/nav-item.tsx), and the one open
const ROW =
  'flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-left outline-focus-ring hover:bg-primary_hover focus-visible:outline-2 focus-visible:-outline-offset-2'
const ROW_HERE = 'bg-secondary hover:bg-secondary_hover'

/** A panel's width: the one being dragged, else the one he kept, else null for the page's own. */
function usePanel(key: string) {
  const kept = Number(useStored(key, '')) || null
  const [drag, setDrag] = useState<number | null>(null)
  return [drag ?? kept, setDrag] as const
}

/**
 * The edge between two panels in the row, dragged as the sidebar's (chat-sidebar.tsx): it moves with the pointer, arrow
 * keys move it 16 px, and a double-click gives the page's own back. The panel after it is the one sized; the one before
 * keeps CHART_MIN px.
 */
function Edge({ label, size, width, onDrag }: { label: string; size: typeof CHAT_W; width: number | null; onDrag: (w: number | null) => void }) {
  const { t } = useT()
  const measure = (handle: HTMLElement) => {
    const [panel, before] = [handle.nextElementSibling, handle.previousElementSibling] as HTMLElement[]
    const from = panel.offsetWidth
    const top = Math.min(size.max, from + before.offsetWidth - CHART_MIN)
    // moving the edge right narrows the panel after it
    return (dx: number) => Math.round(Math.max(size.min, Math.min(top, from - dx)))
  }
  const keepIt = (w: number) => store(size.key, String(w))
  const start = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const handle = e.currentTarget
    handle.setPointerCapture(e.pointerId) // keeps the drag here over the chat's iframe
    const x = e.clientX
    const at = measure(handle)
    const moved = (ev: globalThis.PointerEvent) => onDrag(at(ev.clientX - x))
    const done = (ev: globalThis.PointerEvent) => {
      handle.removeEventListener('pointermove', moved)
      handle.removeEventListener('pointerup', done)
      keepIt(at(ev.clientX - x))
      onDrag(null)
    }
    handle.addEventListener('pointermove', moved)
    handle.addEventListener('pointerup', done)
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -16, ArrowRight: 16 }[e.key]
    if (!step) return
    e.preventDefault()
    keepIt(measure(e.currentTarget)(step))
  }
  return (
    // no room of its own: it lies over the two panels' edges
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={size.min}
      aria-valuemax={size.max}
      aria-valuenow={width ?? undefined}
      tabIndex={0}
      onPointerDown={start}
      onKeyDown={key}
      onDoubleClick={() => store(size.key, '')}
      title={t('Drag to resize, double-click to reset', 'Kéo để đổi cỡ, nhấp đúp để đặt lại')}
      className="relative z-10 -mx-1 w-2 shrink-0 cursor-col-resize touch-none outline-hidden hover:bg-fg-brand-primary/20 focus-visible:bg-fg-brand-primary/30 active:bg-fg-brand-primary/30"
    />
  )
}

// The ask as a line to read and say: without a Chat space id and time in brackets (lib/agents.mjs emmaAsk) or the
// "On your own" lead of a work turn (lib/work.mjs).
const short = (raw: string) => {
  const s = raw.replace(/\s*\(spaces\/[^)]*\)/g, '').replace(/^On your own, from your to-do \(nobody asked yet\): /, '')
  return (s.length > 90 ? `${s.slice(0, 90).trimEnd()}…` : s) || 'a job'
}

/**
 * AnhTuan's AI team around him (Looms of 2026-10-24 and 2026-10-27), laid out like the TEAM orbit: Sophia, Lucas, Leo,
 * Luke, Mike, Emma, Olivia, Cooper, Lucy and Noah, each a Claude chat with their job (lib/agents.mjs). On a wide screen
 * their faces run across the top; picking one shows their page on the left, their chat in the middle and their Documents
 * and Schedule on the right (under the left below 1280 px); a phone opens the chat as its own page. Agents are buttons,
 * not links: in the tab row a link to a chat opens a tab of its own (components/frame-bridge.tsx). The meeting rooms run
 * across the top of Home (components/meeting-rooms.tsx); a room open shows its Decisions on the left and its chat on the right.
 */
export function AgentOrbit({ group, chats: all, loaded }: { group: Group; chats: ChatItem[]; loaded: boolean }) {
  const { t: ui } = useT()
  const { lang, t: tx } = useT()
  const [me, setMe] = useState<{ name: string; avatar: string | null } | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  // A room's chat is the chair's, but it is not one of their chats here (the chats sidebar, their latest) until the room is deleted.
  const { rooms, load: loadRooms, change: changeRooms } = useRooms(group.id)
  const [roomId, setRoomId] = useState<string | null>(null)
  const room = rooms?.find((r) => r.id === roomId) ?? null
  // The Team channel (lib/channel.mjs): its tile shows it in the team's panel, in place of the team list.
  const [channel, setChannel] = useState(false)
  const [lines, setLines] = useState<ChannelLine[] | null>(null)
  const roomIds = new Set((rooms ?? []).map((r) => r.id))
  const chats = all.filter((c) => !roomIds.has(c.id))
  // Set only when an agent, a past chat or a to-do is pressed, so a chats refresh cannot reload it. `chat` is the chat
  // it shows, known once its first reply is saved for a new one.
  const [frame, setFrame] = useState({ src: '', n: 0, chat: '' })
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Record<string, Status> | null>(null)
  const [seen, setSeen] = useState(readSeen)
  const markSeen = (id: string) => {
    const next = { ...readSeen(), [id]: new Date().toISOString() }
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(next))
    } catch {}
    setSeen(next)
  }
  // Stop on an agent's chat (lib/stop.mjs): the stopped agents, id to when; read every 15 s with the rest.
  const [stoppedAgents, setStoppedAgents] = useState<Record<string, string>>({})
  /** His Stop on an agent (its turn ends, its loop work waits), or Start. */
  const stopAgent = (agent: string, on: boolean) =>
    fetch('/api/agents/stop', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agent, on }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setStoppedAgents(j.stopped))
      .catch(() => {})
  // The dots and the team's latest reports, read again every 15 s while the page is open; `clock` moves the Working now
  // minutes on (doingLine).
  const [reports, setReports] = useState<Report[]>([])
  const [clock, setClock] = useState(Date.now)
  const loadStatus = useRef(() => {}) // read now, for his Refresh on an agent's screen (reloadTabs)
  useEffect(() => {
    const load = () => {
      setClock(Date.now())
      fetch('/api/agents/status')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setStatus(j.status))
        .catch(() => {})
      fetch('/api/agents/reports')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setReports(j.reports))
        .catch(() => {})
      fetch('/api/agents/channel')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => setLines(j?.lines ?? []))
        .catch(() => setLines([]))
      fetch('/api/agents/stop')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setStoppedAgents(j.stopped))
        .catch(() => {})
    }
    loadStatus.current = load
    load()
    const t = setInterval(load, 15_000)
    return () => clearInterval(t)
  }, [])
  const [voice, setVoice] = useState({ status: 'idle', paused: false, canPlay: false, agent: '' })
  const [announcing, setAnnouncing] = useState('') // who says a line of this page out loud: Sophia's card, or a report he asked to hear
  const [todo, setTodo] = useState<{ id: string; list: TodoList | null; error: string } | null>(null)
  // When he last opened each agent before this time: anything handed to them after it shows as New (AnhTuan's Loom,
  // 2026-10-28: "can we have something just like a new here indicator").
  const [since, setSince] = useState<Record<string, string>>({})
  const wide = useWide()
  const [chatW, dragChat] = usePanel(CHAT_W.key)
  const chatsShown = useStored(CHATS_KEY, '1') === '1'
  const keptTab = useStored(TAB_KEY, 'conversation')
  // The team calendar in the middle (components/team-calendar.tsx), from Calendar in the team list; an open chat stays.
  const [calendar, setCalendar] = useState(false)
  const reviewList = useReview() // every open PR of the team, under the chart in the whole-team view
  const open = AGENTS.find((a) => a.id === pick) ?? null
  const tabs = tabsOf(open?.id ?? '')
  const tab: Tab = tabs.find((t) => t.id === keptTab)?.id ?? 'conversation'
  const history = open ? chatsOf(open, chats) : []
  const [historyKind, setHistoryKind] = useState<'chats' | 'calls'>('chats')
  const chatHistory = history.filter((c) => !c.call)
  const callHistory = history.filter((c) => c.call)
  const shownHistory = historyKind === 'calls' ? callHistory : chatHistory
  const [renaming, setRenaming] = useState<ChatItem | null>(null) // the chat of theirs he double-clicked to rename
  const openDoing = (open && status?.[open.id]?.busy && status[open.id].doing) || null // their page's Working now line

  // His photo, from the TEAM orbit's last Chat read; his initial until then, or for good if Chat is down. The same read
  // gives the Web team people whose DM lib/open-dm.ts can hand over (the Web team strip did, until 2026-12-01), read again
  // each minute.
  const [people, setPeople] = useState<Person[]>([])
  const [person, setPerson] = useState<string | null>(null) // the one whose DM shows in the middle
  useEffect(() => {
    const read = () =>
      fetch('/api/gchat/team')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j?.me) setMe(j.me)
          if (j?.people) setPeople(j.people)
        })
        .catch(() => {})
    read()
    const t = setInterval(read, 60_000)
    return () => clearInterval(t)
  }, [])

  // The picked agent's to-do, read again each time they are picked; an answer for an earlier pick is dropped. While
  // Olivia writes or Emma reads, it is asked for again every 10 s, and the list they had stays in view meanwhile, as
  // it does for a `quiet` read.
  const todoSeq = useRef(0)
  const loadTodo = (id: string, fresh = false, quiet = false) => {
    const seq = ++todoSeq.current
    setTodo((t) => ({ id, list: (fresh || quiet) && t?.id === id ? t.list : null, error: '' }))
    const read = (again: boolean) =>
      todoFor(id, again)
        .then((list) => {
          if (seq !== todoSeq.current) return
          setTodo({ id, list, error: '' })
          if (list.writing) setTimeout(() => seq === todoSeq.current && read(false), 10_000)
        })
        .catch((err: Error) => seq === todoSeq.current && setTodo({ id, list: null, error: err.message }))
    read(fresh)
  }
  // A line's status follows the team's work: the picked agent's lines are read again, quietly, whenever an agent's dot or
  // chat moves on (the 15 s status read above).
  const beat = status ? JSON.stringify(status) : ''
  const lastBeat = useRef('')
  useEffect(() => {
    const was = lastBeat.current
    lastBeat.current = beat
    if (was && was !== beat && pick) loadTodo(pick, false, true)
  }, [beat, pick])
  // His Refresh on an agent's screen (AgentRefresh; AnhTuan's Figma frame of 2026-12-02): their work table and Queue,
  // Summary, Calendar, Documents, Tools and Links read again, at his tap and once their refresh ends; their chat stays as it
  // is. `fresh` is in those tabs' keys, or tells the ones holding what he types to read again.
  const [fresh, setFresh] = useState(0)
  const reloadTabs = () => {
    setFresh((n) => n + 1)
    loadStatus.current()
    reviewList.load(true)
    if (pick) loadTodo(pick, false, true)
  }

  // The chat each agent last had open here, as the frame reports it (hgm-chat): a new chat is not in the library until
  // its first reply is saved, so coming back to an agent mid-answer still finds it (AnhTuan's Loom, 2026-10-28).
  const kept = useRef<Record<string, string>>({})
  const frameAgent = useRef('')
  const asked = useRef('') // the to-do line Emma was last asked about in the frame (openLine)
  /** A chat in the frame; it lands on their Conversation tab unless `keepTab` (picking an agent, a room). */
  const show = (src: string, chat: string, agent: string, keepTab = false) => {
    if (!keepTab) toChat()
    frameAgent.current = agent
    setHistoryKind(chats.find((c) => c.id === chat)?.call ? 'calls' : 'chats')
    asked.current = ''
    ready.current = false
    listenNext.current = false
    setBusy(false)
    setVoice({ status: 'idle', paused: false, canPlay: false, agent: '' })
    setFrame((f) => ({ src, n: f.n + 1, chat }))
  }
  /** Picks an agent: someone new has their to-do read again, and what came after his last visit marked New. */
  const pickAgent = (id: string) => {
    setRoomId(null)
    setPerson(null)
    if (pick !== id) {
      loadTodo(id)
      const before = readSeen()[id] ?? '' // read before markSeen below: what came after it is New
      setSince((s) => ({ ...s, [id]: before }))
    }
    setPick(id)
    markSeen(id)
  }
  /** Their chat, the one open here last or the latest saved, or a new one with `fresh`. */
  const choose = (a: Agent, fresh = false) => {
    const last = fresh ? '' : (kept.current[a.id] ?? chatsOf(a, chats)[0]?.id ?? '')
    // A click on the agent already open while their chat speaks, on their latest chat, or on whoever is speaking keeps
    // that chat and its voice going (AnhTuan's Loom, 2026-10-28: "I hear Leo say something but when I click on it, it's
    // just open. Can Leo just keep saying?"); a reload would cut the voice. A double-click's first click keeps it too.
    const talking = voice.status === 'speaking' && !voice.paused
    const voiceOf = talking ? voice.agent || pick : '' // a teammate's answer in Sophia's chat speaks in their voice
    if (!fresh && frame.src && ((pick === a.id && (talking || frame.chat === last)) || voiceOf === a.id)) {
      markSeen(a.id)
      return
    }
    pickAgent(a.id)
    if (fresh) delete kept.current[a.id]
    show(last ? `/?chat=${last}` : newChat(a, group), last, a.id, !fresh)
  }
  /**
   * A line of his to-do, an ask in the Needs you table (openAsk): its agent with the chat the line came from, or Emma
   * asked about hers in her chat, as on /todo. Pressed again, the chat is not reloaded (its voice keeps going) and Emma is
   * not asked twice.
   */
  const openLine = (i: Item) => {
    const a = AGENTS.find((x) => x.id === i.agent)
    if (!a || (pick === a.id && (i.chat ? frame.chat === i.chat : asked.current === i.key))) return
    pickAgent(a.id)
    if (i.chat) return show(`/?chat=${i.chat}`, i.chat, a.id)
    // not frame.chat when switching: that is the last agent's chat
    const at = (pick === a.id && frame.chat) || kept.current[a.id] || chatsOf(a, chats)[0]?.id
    show(`${at ? `/?chat=${at}` : newChat(a, group)}&ask=${encodeURIComponent(i.ask ?? '')}`, at ?? '', a.id)
    asked.current = i.key
  }
  // A double-click on an agent talks to them: their chat listens as if he tapped its mic, and a click on them sends
  // (AnhTuan's Loom, 2026-10-28). A chat still loading listens once its session is open (hgm-chat).
  const ready = useRef(false)
  const listenNext = useRef(false)
  const listen = (on: boolean) => {
    if (on) toChat()
    if (on && !ready.current) return void (listenNext.current = true)
    frameRef.current?.contentWindow?.postMessage({ type: 'hgm-listen', on } satisfies ToTab, window.location.origin)
  }
  // A phone has no room beside the orbit: the chat opens as its own page.
  const go = (a: Agent) => {
    setCalendar(false)
    if (wide) return choose(a)
    const last = chatsOf(a, chats)[0]
    window.location.assign(last ? `/?chat=${last.id}` : newChat(a, group))
  }
  /** A room: its chat on the right, as for an agent, or on a phone its own page. `ask`: his Go round, sent once it is open. */
  const openRoom = (r: Room, ask = '') => {
    const src = `/?chat=${r.id}${ask ? `&ask=${encodeURIComponent(ask)}` : ''}`
    if (!wide) return window.location.assign(src)
    if (roomId === r.id && !ask && frame.chat === r.id) return // already open: a reload would cut its voice
    setPick(null)
    setRoomId(r.id)
    setCalendar(false)
    setPerson(null)
    show(src, r.id, '', true)
  }
  /** The Team channel in the team's panel: the whole team on the chart, the channel beside it; a phone has it below. */
  const openChannel = () => {
    setPick(null)
    setRoomId(null)
    setCalendar(false)
    setPerson(null)
    setChannel(true)
    if (!wide) requestAnimationFrame(() => document.getElementById('team-channel')?.scrollIntoView({ behavior: 'smooth' }))
  }
  /** Open chat on a channel line: its room, or its agent with that chat, as a line of his to-do does (openLine). */
  const openLineChat = (l: ChannelLine) => {
    const r = rooms?.find((x) => x.id === l.chat)
    if (r) return openRoom(r)
    const a = AGENTS.find((x) => x.id === l.agent)
    if (!a) return
    if (!wide) return window.location.assign(`/?chat=${l.chat}`)
    pickAgent(a.id)
    show(`/?chat=${l.chat}`, l.chat, a.id)
  }
  /**
   * Summarize on the channel: his ask, as his message in Sophia's chat, which she answers from the channel every turn
   * already carries (AnhTuan's Loom, 2026-11-02). One message, no turn of its own.
   */
  const summarize = () => {
    const a = AGENTS.find((x) => x.id === 'sophia')
    if (!a) return
    const at = kept.current[a.id] || chatsOf(a, chats)[0]?.id
    const src = `${at ? `/?chat=${at}` : newChat(a, group)}&ask=${encodeURIComponent(SUMMARIZE)}`
    if (!wide) return window.location.assign(src)
    pickAgent(a.id)
    show(src, at ?? '', a.id)
  }
  /** Ask the open agent about a to-do, in the chat on the right (the chat page sends `ask` once it is open). */
  const ask = (a: Agent, t: Todo) => {
    // work already there (their Work chat, or the chat with a code change for them): show it rather than ask again
    if (t.open) return show(`/?chat=${t.open}`, t.open, t.mine ? a.id : '')
    const at = frame.chat || kept.current[a.id] || chatsOf(a, chats)[0]?.id
    show(`${at ? `/?chat=${at}` : newChat(a, group)}&ask=${encodeURIComponent(t.ask)}`, at ?? '', a.id)
  }

  /**
   * His tick or cross on a line (AnhTuan's Loom, 2026-10-28: "control of the to-do list ... the check button ... the delete
   * icon to remove a task from Emma, for anyone"): either puts it away on every list (lib/dismissed.mjs), and Emma is
   * told; a tick on an Asana task also ticks it done in Asana, his tap being the yes, as in the Asana view.
   */
  const putAway = async (t: Todo, done: boolean) => {
    try {
      if (done && t.gid) {
        const r = await fetch('/api/asana/task', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gid: t.gid, completed: true }) })
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? (readLang() === 'vi' ? 'Asana không nhận cập nhật. Thử lại nhé.' : 'Asana did not take that. Try again.'))
      }
      const r = await fetch('/api/todo/dismiss', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: t.key, text: `${t.title}: ${t.sub}`, done }) })
      if (!r.ok) throw new Error(readLang() === 'vi' ? 'Không ẩn được mục này. Thử lại nhé.' : 'Could not put it away. Try again.')
      const drop = (l?: Todo[]) => l?.filter((x) => x.key !== t.key)
      setTodo((cur) => (cur?.list ? { ...cur, list: { ...cur.list, items: drop(cur.list.items) ?? [], handed: drop(cur.list.handed), reports: drop(cur.list.reports) } } : cur))
    } catch (err) {
      setTodo((cur) => (cur ? { ...cur, error: (err as Error).message } : cur))
    }
  }
  const tools = (t: Todo, place = 'absolute top-1.5 right-1') => (
    <span className={cx(place, 'flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100')}>
      <button
        type="button"
        onClick={() => putAway(t, true)}
        aria-label={t.gid ? tx(`Done: tick "${t.title}" in Asana`, `Xong: đánh dấu "${t.title}" trên Asana`) : tx(`Done: ${t.title}`, `Xong: ${t.title}`)}
        title={t.gid ? tx('Done (also ticks it in Asana)', 'Xong (cũng đánh dấu hoàn thành trên Asana)') : tx('Done', 'Xong')}
        className="flex size-7 cursor-pointer items-center justify-center rounded-md text-tertiary outline-focus-ring hover:bg-white/8 hover:text-fg-success-primary focus-visible:outline-2"
      >
        <Check aria-hidden="true" className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => putAway(t, false)}
        aria-label={tx(`Remove: ${t.title}`, `Xóa: ${t.title}`)}
        title={tx('Remove from the list', 'Xóa khỏi danh sách')}
        className="flex size-7 cursor-pointer items-center justify-center rounded-md text-tertiary outline-focus-ring hover:bg-white/8 hover:text-error-primary focus-visible:outline-2"
      >
        <XClose aria-hidden="true" className="size-4" />
      </button>
    </span>
  )

  /**
   * His order for the open agent's lines (AnhTuan's Loom, 2026-10-28: "I just drag it ... also need the number ... so Leo
   * will know that okay this is top priority"): a drag, or Alt+arrow, moves a line to another's place among those of its
   * rank, and their lines in the new order are kept (lib/order.mjs), where lib/work.mjs takes the top one first.
   */
  const dragging = useRef<{ section: Section; key: string; rank: number } | null>(null)
  const [over, setOver] = useState('')
  const move = (section: Section, key: string, to: string) => {
    if (!todo?.list || key === to) return
    const list = [...(todo.list[section] ?? [])]
    const from = list.findIndex((x) => x.key === key)
    const at = list.findIndex((x) => x.key === to)
    if (from < 0 || at < 0) return
    list.splice(at, 0, ...list.splice(from, 1))
    const next = { ...todo.list, [section]: list }
    todoSeq.current += 1 // a read still on its way would put the old order back
    setTodo({ ...todo, list: next })
    fetch('/api/todo/order', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ agent: todo.id, keys: [...(next.handed ?? []), ...next.items].map((x) => x.key) }),
    })
      .then((r) => {
        if (!r.ok) throw new Error()
      })
      .catch(() => setTodo((cur) => (cur ? { ...cur, error: readLang() === 'vi' ? 'Không lưu được thứ tự. Thử lại nhé.' : 'Could not keep that order. Try again.' } : cur)))
  }
  /** Where one of their chats stands (lib/agent-status.mjs), for its line in the chats sidebar and Sophia's report from it. */
  const chatState = (agent: string, chat: string): State => status?.[agent]?.chats?.[chat] ?? ''
  /** One team report under Sophia, with where its chat stands (AnhTuan's Loom, 2026-10-28), dimmed once done. */
  const line = (t: Todo, { state, hint }: { state: State; hint: string }) => {
    if (!open) return null
    return (
      <li key={t.key} className={cx('group relative rounded-lg', state === 'done' && 'opacity-60')}>
        <button
          type="button"
          onClick={() => ask(open, t)}
          title={hint}
          className="flex w-full cursor-pointer flex-col rounded-lg py-2 pr-16 pl-2 text-left outline-focus-ring hover:bg-primary_hover focus-visible:outline-2"
        >
          <span className="flex items-center gap-2 text-sm font-medium text-primary">
            <span className="min-w-0 truncate">{t.title}</span>
            <Pill state={state} />
          </span>
          <span className={cx(t.more ? 'truncate' : 'line-clamp-2', 'text-xs', t.late ? 'text-error-primary' : 'text-tertiary')}>{subDueText(t.sub, lang)}</span>
        </button>
        {t.more && (
          <details className="px-2 pb-1 text-xs text-tertiary">
            <summary className="cursor-pointer rounded font-semibold outline-focus-ring select-none hover:text-secondary focus-visible:outline-2">{tx('Details', 'Chi tiết')}</summary>
            <p className="mt-1 border-l-2 border-secondary pl-3 whitespace-pre-wrap">{t.more}</p>
          </details>
        )}
        {tools(t)}
      </li>
    )
  }

  /** Who handed a row: his photo for 'me', an agent's face, with their name for the screen reader and the pointer. */
  const handedBy = (by?: string, withName = false) => {
    const a = by && by !== 'me' ? byId[by] : null
    if (by !== 'me' && !a) return null
    const name = a ? a.name : (me?.name ?? 'AnhTuan')
    return (
      <span title={tx(`Handed by ${name}`, `Do ${name} giao`)} className="flex items-center gap-1.5">
        {a ? <Mark agent={a} className="size-7 shrink-0" /> : <Face src={me?.avatar ?? null} name={name} className="size-7 shrink-0 text-xs" />}
        <span className={withName ? 'text-sm text-tertiary' : 'sr-only'}>{withName ? tx(`Handed by ${name}`, `Do ${name} giao`) : name}</span>
      </span>
    )
  }
  // A row's details (JobDialog); a click waits a moment, so the first click of a double-click does not ask too.
  const [detail, setDetail] = useState<Todo | null>(null)
  const clickTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [allDone, setAllDone] = useState<Record<string, boolean>>({}) // a section whose done rows are all unfolded
  /**
   * One row of the open agent's table, with its status (AnhTuan's Loom, 2026-10-28: "so hard for me to understand what's
   * going on for each person"); numbered and movable in its section, dimmed once done, every other one filled.
   */
  const row = (t: Todo, n: number, i: number, section: Section) => {
    if (!open) return null
    const state = t.status ?? ''
    const rank = RANK[state]
    const movable = state !== 'done'
    const hint = section === 'handed'
      ? t.open
        ? tx('Click to open the chat it is in', 'Nhấn để mở đoạn chat tương ứng')
        : tx(`Click to ask ${open.name} to work it`, `Nhấn để nhờ ${open.name} làm việc này`)
      : tx(`Click to ask ${open.name} about this`, `Nhấn để hỏi ${open.name} về việc này`)
    // Too narrow for columns (the panel is about 300px beside a chat at 1440), a row stacks: website, status and face,
    // then the task, then its progress
    const cell = 'px-3 py-3 align-middle @max-[40rem]:p-0'
    return (
      <tr
        key={t.key}
        draggable={movable}
        onDragStart={(e) => {
          dragging.current = { section, key: t.key, rank }
          e.dataTransfer.setData(LINE_DRAG, t.key)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragOver={(e) => {
          const d = dragging.current
          if (!movable || !d || d.section !== section || d.rank !== rank || !e.dataTransfer.types.includes(LINE_DRAG)) return
          e.preventDefault()
          if (over !== t.key) setOver(t.key)
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver('')}
        onDrop={(e) => {
          const d = dragging.current
          setOver('')
          if (!d) return
          e.preventDefault()
          move(section, d.key, t.key)
        }}
        onDragEnd={() => {
          dragging.current = null
          setOver('')
        }}
        // a click asks them, as a line did; a double-click, or Enter on its task (a click with no detail), opens its details
        onClick={(e) => {
          clearTimeout(clickTimer.current)
          if (e.detail === 0) return setDetail(t)
          if (e.detail === 1) clickTimer.current = setTimeout(() => ask(open, t), 250)
        }}
        onDoubleClick={() => {
          clearTimeout(clickTimer.current)
          setDetail(t)
        }}
        className={cx(
          'group cursor-pointer hover:bg-primary_hover @max-[40rem]:flex @max-[40rem]:flex-wrap @max-[40rem]:items-center @max-[40rem]:gap-x-3 @max-[40rem]:gap-y-2 @max-[40rem]:px-4 @max-[40rem]:py-3',
          i % 2 === 1 && 'bg-white/[0.03]', // not bg-secondary: here that is the blue of a selected item (globals.css)
          state === 'done' && 'opacity-60',
          over === t.key && 'outline-2 -outline-offset-2 outline-brand',
        )}
      >
        <td className={cx(cell, 'pl-4 @max-[40rem]:order-1 @max-[40rem]:min-w-0 @max-[40rem]:flex-1')}>
          <SiteCell site={t.site} />
        </td>
        <td className={cx(cell, '@max-[40rem]:order-2')}>{state ? <Pill state={state} /> : <span className="text-sm text-quaternary @max-[40rem]:hidden">—</span>}</td>
        <td className={cx(cell, '@max-[40rem]:order-4 @max-[40rem]:min-w-0 @max-[40rem]:basis-full')}>
          <button
            type="button"
            data-line={t.key}
            onKeyDown={(e) => {
              if (!movable || !e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
              e.preventDefault()
              const peers = (todo?.list?.[section] ?? []).filter((x) => RANK[x.status ?? ''] === rank)
              const to = peers[peers.findIndex((x) => x.key === t.key) + (e.key === 'ArrowUp' ? -1 : 1)]
              if (!to) return
              move(section, t.key, to.key)
              requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-line="${CSS.escape(t.key)}"]`)?.focus())
            }}
            aria-keyshortcuts={movable ? 'Enter Alt+ArrowUp Alt+ArrowDown' : 'Enter'}
            title={`${hint}${tx(', double-click or Enter for its details.', ', nhấp đúp hoặc bấm Enter để xem chi tiết.')}${movable ? tx(' Drag it, or Alt+arrow, to change the order.', ' Kéo thả hoặc bấm Alt+mũi tên để đổi thứ tự.') : ''}`}
            className="flex w-full min-w-0 cursor-pointer flex-col rounded text-left outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-primary">
              {n > 0 && <span className="shrink-0 text-xs text-tertiary tabular-nums">{n}</span>}
              {t.at && t.at > (since[open.id] ?? '') && (
                <span className="shrink-0 rounded bg-brand-solid px-1.5 py-px text-[10px] font-bold tracking-wide text-primary_on-brand uppercase">{tx('New', 'Mới')}</span>
              )}
              <span className="min-w-0 truncate">{t.title}</span>
            </span>
            <span className={cx('truncate text-sm', t.late ? 'text-error-primary' : 'text-tertiary')}>{subDueText(t.sub, lang)}</span>
          </button>
        </td>
        <td className={cx(cell, '@max-[40rem]:order-3')}>{handedBy(t.by)}</td>
        <td className={cx(cell, '@max-[40rem]:order-5 @max-[40rem]:flex-1')}>
          <JobProgress t={t} state={state} />
        </td>
        {/* his tick and cross; their clicks are not the row's */}
        <td
          className="py-3 pr-2 align-middle @max-[40rem]:order-6 @max-[40rem]:p-0"
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          {tools(t, 'relative')}
        </td>
      </tr>
    )
  }
  /** One section's rows in RANK order, its done ones dimmed at the bottom with all but 3 folded away, as Lines does. */
  const rows = (list: Todo[], section: Section) => {
    const live = list.filter((x) => x.status !== 'done').sort((a, b) => RANK[a.status ?? ''] - RANK[b.status ?? ''])
    const done = list.filter((x) => x.status === 'done')
    const shown = [...live, ...(allDone[section] ? done : done.slice(0, 3))]
    return (
      <>
        {shown.map((t, i) => row(t, i < live.length ? i + 1 : 0, i, section))}
        {done.length > 3 && (
          <tr className="@max-[40rem]:block">
            <td colSpan={6} className="px-4 py-2 @max-[40rem]:block">
              <button
                type="button"
                onClick={() => setAllDone((s) => ({ ...s, [section]: !s[section] }))}
                className="cursor-pointer rounded text-xs font-semibold text-tertiary outline-focus-ring hover:text-secondary focus-visible:outline-2"
              >
                {allDone[section] ? tx('Fold the done ones', 'Thu gọn việc đã xong') : tx(`${done.length - 3} more done`, `Xem thêm ${done.length - 3} việc đã xong`)}
              </button>
            </td>
          </tr>
        )}
      </>
    )
  }
  /** A section's name across the table, as Untitled UI groups a table's rows. */
  const sectionRow = (label: string, count: number) => (
    <tr className="@max-[40rem]:block">
      <th colSpan={6} scope="colgroup" className="border-y border-secondary px-4 py-2 text-left text-xs font-semibold text-secondary @max-[40rem]:block">
        {label} <span className="font-normal text-tertiary">· {count}</span>
      </th>
    </tr>
  )

  // Sophia tells him when someone finished a job in their own chat while he was not watching it, one at a time, oldest
  // first, and offers to pull them in (AnhTuan's Loom, 2026-10-28: "Lucas finished the job ... do you want to hear from
  // him ... and we pull Lucas in"). A handoff answer in her own chat makes no report, so hearing one cannot start another.
  // ponytail: "watching" is this page's seen time, so a reply he read in another tab still comes up once.
  const [told, setTold] = useState(readTold)
  const news = reports.filter((r) => r.chat && r.agent !== 'sophia' && r.at > told && r.at > (seen[r.agent] ?? '')).reverse()
  const head = news[0]
  const nameOf = (id: string) => AGENTS.find((a) => a.id === id)?.name ?? id
  const done = (r: Report) => {
    try {
      localStorage.setItem(TOLD_KEY, r.at)
    } catch {}
    setTold(r.at)
  }
  /**
   * The agent tells him in their own voice what they already reported (lib/reports.mjs: a fix job's Done line and PR, a
   * turn's reply), shown on the card and said at once. Never a new turn: asking them "what you did" started one that did
   * the finished job again and even handed it on, Lucas to Leo re-reading Sanity (AnhTuan's Loom, 2026-11-02).
   */
  const [heard, setHeard] = useState<{ agent: string; text: string; chat: string; replies: string[] } | null>(null)
  const hear = (r: Report) => {
    done(r)
    play(r)
  }
  /** Hear in the Needs you table (components/needs-you.tsx): that agent's report for the chat, else their latest, else none. */
  const hearAsk = (agent: string, chat: string) =>
    play(reportFor(reports, agent, chat) ?? { id: '', at: '', agent, chat, asked: '', said: '' })
  /** An ask of that table that is a question: its chat, opened here (openLine); a phone opens it as its own page. */
  const openAsk = (i: Item) => {
    if (wide) return openLine(i)
    window.location.assign(i.chat ? `/?chat=${i.chat}` : `/?group=${group.id}&agent=${i.agent}&ask=${encodeURIComponent(i.ask ?? '')}`)
  }
  const play = (r: Report) => {
    const text = r.said?.trim() || 'Nothing new to report'
    setHeard({ agent: r.agent, text, chat: r.chat, replies: r.replies ?? [] })
    voiceOut.current?.postMessage('orbit') // he asked: the other screen pages stop, as when he uses one (app/page.tsx)
    announce.current?.pause()
    void say(text, r.agent)
  }
  /** Close the card, as Close does. */
  const unhear = () => {
    if (heard && announcing === heard.agent) announce.current?.pause()
    setHeard(null)
  }
  /** One of the card's answers, sent as his message in the chat the report came from (the chat page sends `ask`). */
  const answer = (text: string) => {
    if (!heard) return
    unhear()
    const src = `/?chat=${heard.chat}&ask=${encodeURIComponent(text)}`
    if (!wide) return window.location.assign(src)
    pickAgent(heard.agent)
    show(src, heard.chat, heard.agent)
  }
  // One voice at a time (AnhTuan's Loom, 2026-10-28: "Lucas speaking and Sophia speaking at the same time"): a report
  // said here stops when the open chat speaks or listens, or any screen page takes the voice (app/page.tsx, the hgm-voice
  // channel).
  const announce = useRef<HTMLAudioElement | null>(null)
  const quiet = !(voice.status === 'speaking' && !voice.paused) && voice.status !== 'listening'
  useEffect(() => {
    if (!quiet) announce.current?.pause()
  }, [quiet])
  const voiceOut = useRef<BroadcastChannel | null>(null)
  useEffect(() => {
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('hgm-voice')
    if (channel) channel.onmessage = () => announce.current?.pause()
    voiceOut.current = channel
    return () => channel?.close()
  }, [])
  /** A line in `agent`'s voice, piece by piece within the speech route's limit (lib/strip.mjs, as lib/speaker.ts). */
  const say = (text: string, agent = 'sophia'): Promise<void> => {
    const [piece, ...rest] = splitLong(stripInline(text))
    if (!piece) return Promise.resolve()
    return fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: piece, agent }) })
      .then((r) => (r.ok && r.status !== 204 ? r.blob() : null)) // 204: the team is paused, no agent is heard
      .then((b) => {
        if (!b) return
        const audio = new Audio(URL.createObjectURL(b))
        announce.current = audio
        audio.onplay = () => setAnnouncing(agent)
        audio.onpause = () => setAnnouncing('')
        audio.onended = () => {
          setAnnouncing('')
          if (rest.length && announce.current === audio) void say(rest.join(' '), agent)
        }
        return audio.play()
      })
      .catch(() => {})
  }
  // Her "just finished" card waits on the page unsaid, day and night (lib/quiet.mjs; AnhTuan, 2026-10-28), and she says
  // nothing else unasked: her half-hour "Break." and "Back to work" went on 2026-11-13.

  // A wide screen opens on the whole team, his Home (AnhTuan's Loom, 2026-12-02: the screen opens there; Sophia's chat
  // from 2026-10-24, as he talks mostly to her), unless a reload finds the room or agent he had open in this tab still
  // there (OPEN_KEY). Never inside a chat frame: this page loaded there would open a frame of its own, again and again.
  const greeted = useRef(false)
  useEffect(() => {
    if (!loaded || !rooms || !wide || greeted.current || window.name === ORBIT_FRAME) return // rooms: a room may be what was open
    greeted.current = true
    if (peekOpenDm()?.home) return void takeOpenDm() // his gem in the tab row or Shift+R (applyOpenDm): the whole team
    const was = readOpen()
    if (was.channel) return openChannel()
    const r = rooms.find((x) => x.id === was.room)
    if (r) return openRoom(r)
    const a = AGENTS.find((x) => x.id === was.agent)
    if (!a) return
    const chat = chats.find((c) => c.id === was.chat)?.id
    if (chat) kept.current[a.id] = chat
    choose(a)
  }) // every render until it has run once: loaded and wide can each come late
  // what is open, kept from the greeting on: before it, this would wipe what the reload is to open
  useEffect(() => {
    if (!greeted.current) return
    try {
      sessionStorage.setItem(OPEN_KEY, JSON.stringify(roomId ? { room: roomId } : pick ? { agent: pick, chat: frame.chat } : channel ? { channel } : {}))
    } catch {}
  }, [roomId, pick, frame.chat, channel])

  // The chat page in the frame talks to its parent as if it were the tab row (lib/frame.ts), as in the TEAM orbit.
  useEffect(() => {
    const listen = (e: MessageEvent<ToRow>) => {
      if (e.origin !== window.location.origin || !frameRef.current || e.source !== frameRef.current.contentWindow) return
      const m = e.data
      if (m?.type === 'hgm-voice') setVoice({ status: m.status, paused: m.paused, canPlay: m.canPlay, agent: m.agent ?? '' })
      else if (m?.type === 'hgm-busy') setBusy(m.busy)
      else if (m?.type === 'hgm-reply' || m?.type === 'hgm-chat') {
        ready.current = true
        if (listenNext.current) {
          listenNext.current = false
          frameRef.current.contentWindow?.postMessage({ type: 'hgm-listen', on: true } satisfies ToTab, window.location.origin)
        }
        const agent = frameAgent.current
        if (agent) kept.current[agent] = m.chat
        setFrame((f) => (f.chat === m.chat ? f : { ...f, chat: m.chat }))
        if (m.type === 'hgm-reply' && !agent) loadRooms() // a room's chat: its Decisions may have grown
        if (agent && m.type === 'hgm-reply') {
          // a reply he watched land is not new to him: no green dot for it
          const next = { ...readSeen(), [agent]: new Date().toISOString() }
          try {
            localStorage.setItem(SEEN_KEY, JSON.stringify(next))
          } catch {}
          setSeen(next)
        }
      }
      else if (m?.type === 'hgm-open' || m?.type === 'hgm-home') {
        if (inTab()) toRow(m)
        else window.location.href = m.url
      }
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [loadRooms])

  const speaking = voice.status === 'speaking' && !voice.paused
  // Whose face pulses: the agent whose voice the open chat is speaking in (a teammate's handoff answer speaks in theirs, and
  // in a room each one in theirs), or Sophia saying her card, or the agent whose report he asked to hear.
  const speakingId = announcing || (speaking && (open || room) && wide ? voice.agent || open?.id || room?.chair || '' : '')
  // the chart is small, with the agent's work or the room's Decisions left of it and their chat on its right
  const side = Boolean((open || room) && wide)
  // What the middle shows: the open agent's own page, the open room's decisions, the team calendar, or home (the chart)
  const talkTo = wide ? people.find((p) => p.space === person) : undefined
  const page = talkTo ? 'person' : wide && calendar ? 'calendar' : side && open ? 'agent' : side && room ? 'room' : 'home'
  // an open agent's own screen: their tabs across its top, the Conversation tab being the chat on the right made full width
  const agentPage = page === 'agent' ? open : null
  const goHome = () => {
    setPick(null)
    setRoomId(null)
    setChannel(false)
    setCalendar(false)
    setPerson(null)
  }
  /** A person handed over through lib/open-dm.ts: their DM in the middle, and what they sent marked seen. */
  const openPerson = (p: Person) => {
    setPerson(p.space)
    setCalendar(false)
    const seen = p.waiting.at(-1)?.time
    if (seen) send('/api/gchat/team', 'POST', { space: p.space, time: seen })
  }
  /** Ask Emma about a DM: her chat on the right with the ask, the DM staying in the middle. */
  const askEmma = (p: Person) => {
    const a = byId.emma
    if (!a) return
    const at = kept.current.emma || chatsOf(a, chats)[0]?.id
    const ask = `Read my Google Chat direct message with ${p.name} (${p.space}). What is ${p.name.split(' ')[0]} asking me for, and what should I do next? If a reply would help, draft it for me to send.`
    setRoomId(null)
    setPick('emma')
    markSeen('emma')
    show(`${at ? `/?chat=${at}` : newChat(a, group)}&ask=${encodeURIComponent(ask)}`, at ?? '', 'emma')
  }
  // His order for the team list (AnhTuan's Loom, 2026-11-09, 8:40 PM: "drag it on top, for example Olivia"): dragged or
  // Alt+arrowed, kept in this browser; an agent he never placed joins at the bottom.
  const teamOrder = useStored(TEAM_ORDER, '[]')
  const team = inOrder(AGENTS, (() => {
    try {
      const ids = JSON.parse(teamOrder)
      return Array.isArray(ids) ? ids : []
    } catch {
      return []
    }
  })(), (a: Agent) => a.id)
  const teamDrag = useRef('')
  const [teamOver, setTeamOver] = useState('')
  const moveAgent = (id: string, to: string) => {
    setTeamOver('')
    if (id === to) return
    const ids = team.map((a) => a.id)
    ids.splice(ids.indexOf(to), 0, ...ids.splice(ids.indexOf(id), 1))
    store(TEAM_ORDER, JSON.stringify(ids))
  }
  /**
   * A finished job on the calendar: its chat on the right, the calendar staying in the middle. A room's chat opens as the
   * room (a chair at work there, the Design sync's report), as a channel line's does; the chat already open stays, so a
   * voice in it is not cut (Working now's Open chat, 2026-11-11). Every Open chat lands on their Conversation tab.
   */
  const openReportChat = (agent: string, chat: string) => {
    const r = rooms?.find((x) => x.id === chat)
    if (r) return openRoom(r)
    if (!AGENTS.some((a) => a.id === agent)) return
    toChat()
    if (pick === agent && frame.chat === chat) return
    pickAgent(agent)
    show(`/?chat=${chat}`, chat, agent)
  }
  const items = todo?.id === pick ? todo : null
  // the open details follow the row as its status moves on, and close when the row goes
  const current = detail && [...(items?.list?.handed ?? []), ...(items?.list?.items ?? [])].find((x) => x.key === detail.key)
  const byId = Object.fromEntries(AGENTS.map((a) => [a.id, a])) as Record<string, Agent>
  // His Home, or a DM or Emma, handed over by another tab (components/tabs-shell.tsx teamHome, lib/open-dm.ts): taken
  // once the people are read, or when the tab row says one waits while this page is open. Kept until its person is listed.
  const applyOpenDm = () => {
    const d = peekOpenDm()
    if (!d) return
    // his Home (the tab row's gem, Shift+R): the whole team, as this page's own Home; a wide page not yet greeted takes it
    // in the greeting instead, which would open what a reload found after it
    if (d.home) {
      if (wide && !greeted.current) return
      takeOpenDm()
      return goHome()
    }
    if (d.agent && byId[d.agent]) {
      takeOpenDm()
      setPerson(null)
      setCalendar(false)
      choose(byId[d.agent])
      return
    }
    const p = people.find((x) => x.space === d.space)
    if (!p) return
    takeOpenDm()
    openPerson(p)
  }
  const applyRef = useRef(applyOpenDm)
  applyRef.current = applyOpenDm
  useEffect(() => {
    if (people.length) applyRef.current()
  }, [people])
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === window.parent && e.data?.type === OPEN_DM_MESSAGE) applyRef.current()
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [])
  /** One agent on the chart: their mark, name and, when there is room, their role. */
  const dotFor = (id: string) => {
    const s = status?.[id]
    if (!s) return null
    if (s.review) return { ...DOTS[0], n: s.review }
    if (s.waiting) return { ...DOTS[1], n: s.waiting }
    if (s.queued) return { ...DOTS[4], n: s.queued }
    if (s.latest && pick !== id && s.latest > (seen[id] ?? '')) return { ...DOTS[2], n: 0 }
    if (s.busy) return { ...DOTS[3], n: 0 }
    return null
  }
  const seat = (a: Agent) => {
    const dot = dotFor(a.id)
    const hearing = Boolean(side) && pick === a.id && voice.status === 'listening' // their chat's mic is open
    const talking = a.id === speakingId // their voice is the one speaking
    return (
      <button
        type="button"
        // click: open their chat; double-click: talk to them; a click while they listen sends it
        onClick={(e) => (hearing ? listen(false) : e.detail === 2 && wide ? listen(true) : go(a))}
        aria-pressed={pick === a.id}
        aria-label={`${a.name}, ${agentRole(a.id, a.role, lang)}${hearing ? tx(', listening: press to send', ', đang nghe: nhấn để gửi') : ''}${dot ? `, ${dot.n ? `${dot.n} ` : ''}${dot.label[lang].toLowerCase()}` : ''}`}
        title={hearing ? tx(`${a.name} is listening. Click to send.`, `${a.name} đang nghe. Nhấn để gửi.`) : tx(`Click to open ${a.name}'s chat, double-click to talk`, `Nhấn để mở chat với ${a.name}, nhấp đúp để nói chuyện`)}
        className="flex max-w-full cursor-pointer flex-col items-center gap-1.5 rounded-xl p-1 outline-focus-ring focus-visible:outline-2"
      >
        <span className="relative">
          {/* a heartbeat around them while they listen (AnhTuan's Loom, 2026-10-28: "indicator of Sophia listening") */}
          {/* and while they speak (AnhTuan's Loom, 2026-10-28: "heartbeat ... so I can know it"): red as the mic, Claude's
              colour as the chat page's Speaking */}
          {(hearing || talking) && (
            <span
              aria-hidden="true"
              className={cx('absolute inset-0 rounded-full motion-safe:animate-ping', hearing ? 'bg-error-solid/60' : 'bg-fg-brand-primary/60')}
            />
          )}
          <Mark
            agent={a}
            className={cx(
              'relative ring-3 transition-all duration-200 ease-out',
              side ? 'size-10' : 'size-14 sm:size-16',
              pick === a.id ? 'ring-brand' : 'ring-transparent',
              (hearing || talking) && 'hgm-avatar',
            )}
            state={hearing ? 'listening' : talking ? 'speaking' : undefined}
          />
          {dot && (
            <span
              aria-hidden="true"
              className={cx(
                'absolute -top-0.5 -right-0.5 flex items-center justify-center rounded-full text-[10px] font-semibold text-white ring-2 ring-[color:var(--color-bg-primary)]',
                dot.n ? 'h-4.5 min-w-4.5 px-1' : 'size-3.5',
                dot.color,
                (dot.key === 'busy' || (dot.key === 'queued' && status?.[a.id]?.busy)) && 'motion-safe:animate-pulse',
              )}
            >
              {dot.n || null}
            </span>
          )}
        </span>
        <span className="text-sm font-semibold text-primary">{a.name}</span>
      {/* the small chart, or a phone's, has no room for the roles; the lists have them */}
        {/* cut to its column, so Lucy's under Cooper stays inside the chart */}
        {!side && <span className="-mt-1.5 hidden max-w-[min(10rem,100%)] truncate text-xs text-tertiary sm:block">{agentRole(a.id, a.role, lang)}</span>}
      </button>
    )
  }

  /** The tabs' keys, as a tab list's: arrows move to the next tab and open it, Home and End to the first and last. */
  const tabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex((t) => t.id === tab)
    const to = ({ ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: tabs.length - 1 } as Record<string, number>)[e.key]
    if (to === undefined) return
    e.preventDefault()
    const next = tabs[(to + tabs.length) % tabs.length].id
    store(TAB_KEY, next)
    requestAnimationFrame(() => document.getElementById(`agent-tab-${next}`)?.focus())
  }

  const notes = (
    <>
        {heard && byId[heard.agent] && (
          <div className={cx('mx-auto mb-4 flex w-full shrink-0 items-start gap-3 rounded-xl bg-primary_hover px-4 py-3', !side && 'max-w-140')}>
            <Mark agent={byId[heard.agent]} className="size-8 shrink-0" state={announcing === heard.agent ? 'speaking' : undefined} />
            <div className="min-w-0 flex-1">
              <p className="max-h-48 overflow-y-auto text-sm break-words whitespace-pre-wrap text-secondary">
                <span className="font-semibold text-primary">{nameOf(heard.agent)}:</span> {heard.text.replace(/^\s*\*\*[^*\n]+:\*\*\s*/, '').replace(/\*\*/g, '')}
              </p>
              {/* the short answers the report asks for, one tap each (AnhTuan's Loom of Emma's card, 2026-11-02), then Close */}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {heard.chat &&
                  heard.replies.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => answer(r)}
                      className="h-8 cursor-pointer rounded-lg bg-brand-solid px-3 text-sm font-semibold text-primary_on-brand outline-focus-ring hover:bg-brand-solid_hover focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      {r}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={unhear}
                  className="h-8 cursor-pointer rounded-lg px-3 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
                >
                  {tx('Close', 'Đóng')}
                </button>
              </div>
            </div>
          </div>
        )}
        {head && !inTab() && (
          <div role="status" className={cx('mx-auto mb-4 flex w-full shrink-0 items-start gap-3 rounded-xl bg-primary_hover px-4 py-3', !side && 'max-w-140')}>
            <Mark agent={AGENTS[0]} className="size-8 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-secondary">
                <span className="font-semibold text-primary">Sophia:</span>{' '}
                {tx(
                  `${nameOf(head.agent)} just finished “${short(head.asked)}”. Want to hear from ${nameOf(head.agent)}?`,
                  `${nameOf(head.agent)} vừa xong “${short(head.asked)}”. Anh có muốn nghe ${nameOf(head.agent)} báo cáo không?`,
                )}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => hear(head)}
                  className="flex h-8 cursor-pointer items-center gap-2 rounded-lg bg-brand-solid px-3 text-sm font-semibold text-primary_on-brand outline-focus-ring hover:bg-brand-solid_hover focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {byId[head.agent] && <Mark agent={byId[head.agent]} className="size-5" />}
                  {tx(`Hear from ${nameOf(head.agent)}`, `Nghe ${nameOf(head.agent)} báo cáo`)}
                </button>
                <button
                  type="button"
                  onClick={() => done(head)}
                  className="h-8 cursor-pointer rounded-lg px-3 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
                >
                  {tx('Later', 'Để sau')}
                </button>
                {news.length > 1 && <span className="text-xs text-tertiary">{tx(`${news.length - 1} more after this`, `Còn ${news.length - 1} báo cáo sau mục này`)}</span>}
              </div>
            </div>
          </div>
        )}
    </>
  )

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain lg:flex-row lg:overflow-hidden">
      {/* The left menu of a wide screen (AnhTuan in Olivia's chat, 2026-12-01: "all agents on the left side menu, with name
          and 1 short description"): Home (the org chart), Calendar and the Team channel, then each agent in his order
          (dragged, or Alt+arrows; this browser's hgm-team-order), one row each with their face, dot, name and their role
          from settings.json, a working one's what and why on hover. It ran across the top as faces from AnhTuan's Loom
          "Bringing the AI Team to the Lab" (2026-11-10). It has the AI team alone: the Web team people left it (AnhTuan in
          Olivia's chat, 2026-11-26: "no, for all these"), and the Web team strip that kept them on other tabs went on
          2026-12-01. A phone keeps the chart, with the rooms across its top. */}
      {wide && (
        // 272 px: the longest role, Olivia's, on one line beside her face
        <nav aria-label={tx('The AI team', 'Đội ngũ AI')} className="flex w-68 shrink-0 flex-col gap-0.5 overflow-y-auto overscroll-contain border-r border-secondary px-2 py-3">
          {(
            [
              ['home', tx('Home', 'Trang chủ'), tx('The whole team', 'Toàn bộ đội ngũ'), HomeLine, page === 'home' && !channel, goHome],
              [
                'calendar',
                tx('Calendar', 'Lịch trình'),
                tx('The team’s week', 'Tuần của cả đội'),
                Calendar,
                page === 'calendar',
                () => {
                  setPerson(null)
                  setCalendar(true)
                },
              ],
              ['channel', tx('Team channel', 'Kênh nhóm'), tx('Kept by Sophia', 'Sophia ghi chép'), Hash01, channel && !side, openChannel],
            ] as const
          ).map(([id, name, about, Icon, here, onClick]) => (
            <button key={id} type="button" onClick={onClick} aria-current={here ? 'page' : undefined} className={cx(ROW, here && ROW_HERE)}>
              <span
                aria-hidden="true"
                className={cx('flex size-8 shrink-0 items-center justify-center rounded-full ring-1 ring-secondary ring-inset', here ? 'text-fg-secondary' : 'text-fg-quaternary')}
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-primary">{name}</span>
                <span className="block truncate text-xs text-tertiary">{about}</span>
              </span>
            </button>
          ))}
          <span aria-hidden="true" className="mx-2 my-2 h-px shrink-0 bg-[var(--color-border-secondary)]" />
          <ul aria-label={tx('Your team', 'Đội ngũ của anh')} className="flex flex-col gap-0.5">
            {team.map((a) => {
              const dot = dotFor(a.id)
              const here = page === 'agent' && pick === a.id
              // a working one says what and why on hover (AnhTuan's Loom, 2026-11-11: "I don't know what and why they are working")
              const doing = status?.[a.id]?.busy && status[a.id].doing
              const line = doing ? doingLine(doing, clock, lang) : ''
              const role = agentRole(a.id, a.role, lang)
              return (
                <li
                  key={a.id}
                  data-agent={a.id}
                  draggable
                  onDragStart={(e) => {
                    teamDrag.current = a.id
                    e.dataTransfer.setData(AGENT_DRAG, a.id)
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragOver={(e) => {
                    if (!teamDrag.current || !e.dataTransfer.types.includes(AGENT_DRAG)) return
                    e.preventDefault()
                    if (teamOver !== a.id) setTeamOver(a.id)
                  }}
                  onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setTeamOver('')}
                  onDrop={(e) => {
                    if (!teamDrag.current) return
                    e.preventDefault()
                    moveAgent(teamDrag.current, a.id)
                  }}
                  onDragEnd={() => {
                    teamDrag.current = ''
                    setTeamOver('')
                  }}
                  // up and down now the list runs down; left and right still move one as they did across the top
                  onKeyDown={(e) => {
                    const step = e.altKey ? ({ ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 } as Record<string, number>)[e.key] : 0
                    if (!step) return
                    e.preventDefault()
                    const to = team[team.indexOf(a) + step]
                    if (!to) return
                    moveAgent(a.id, to.id)
                    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-agent="${a.id}"] button`)?.focus())
                  }}
                  className={cx('rounded-md', teamOver === a.id && 'outline-2 -outline-offset-2 outline-brand')}
                >
                  <button
                    type="button"
                    aria-current={here ? 'page' : undefined}
                    aria-label={`${a.name}, ${role}${dot ? `, ${dot.n ? `${dot.n} ` : ''}${dot.label[lang].toLowerCase()}` : ''}${line ? `${tx('. Working now: ', '. Đang làm: ')}${line}` : ''}`}
                    aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                    title={line || tx(`${a.name}, ${role}. Drag, or Alt+arrow, to change the order.`, `${a.name}, ${role}. Kéo thả hoặc bấm Alt+mũi tên để đổi thứ tự.`)}
                    onClick={() => {
                      setCalendar(false)
                      choose(a)
                    }}
                    className={cx(ROW, here && ROW_HERE)}
                  >
                    <span className="relative shrink-0">
                      <Mark agent={a} className={cx('size-8', a.id === speakingId && 'hgm-avatar')} state={a.id === speakingId ? 'speaking' : undefined} />
                      {dot && (
                        <span
                          aria-hidden="true"
                          className={cx(
                            'absolute -top-0.5 -right-0.5 flex items-center justify-center rounded-full text-[10px] font-semibold text-white ring-2 ring-[color:var(--color-bg-primary)]',
                            dot.n ? 'h-4 min-w-4 px-1' : 'size-3',
                            dot.color,
                            (dot.key === 'busy' || (dot.key === 'queued' && status?.[a.id]?.busy)) && 'motion-safe:animate-pulse',
                          )}
                        >
                          {dot.n || null}
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-primary">{a.name}</span>
                      <span className="block truncate text-xs text-tertiary">{role}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
      )}
      {/* on a phone this wrapper is no box at all, so the page scrolls as it did */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col max-lg:contents">
      {agentPage && (
        <div className="flex shrink-0 items-center gap-4 border-b border-secondary px-4 md:px-6">
          <h2 className="flex min-w-0 shrink-0 items-center gap-2.5 py-3 text-md font-semibold text-primary">
            <Mark agent={agentPage} className="size-8 shrink-0" />
            <span className="truncate">{agentPage.name}</span>
          </h2>
          {/* one tab of theirs at a time (TABS), as /todo's tabs look; arrows move between them, as a tab list's do */}
          <div role="tablist" aria-label={tx(`${agentPage.name}'s screen`, `Màn hình của ${agentPage.name}`)} onKeyDown={tabKey} className="flex min-w-0 gap-1 overflow-x-auto py-2">
            {tabs.map((tabItem) => (
              <button
                key={tabItem.id}
                id={`agent-tab-${tabItem.id}`}
                type="button"
                role="tab"
                aria-selected={tab === tabItem.id}
                aria-controls={tabItem.id === 'conversation' ? 'agent-conversation' : 'agent-tab-panel'}
                tabIndex={tab === tabItem.id ? 0 : -1}
                onClick={() => store(TAB_KEY, tabItem.id)}
                className={cx(
                  'shrink-0 cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold whitespace-nowrap outline-focus-ring focus-visible:outline-2',
                  tab === tabItem.id ? 'bg-secondary text-primary' : 'text-tertiary hover:bg-primary_hover hover:text-secondary',
                )}
              >
                {tabItem.label[lang]}
              </button>
            ))}
          </div>
          <AgentRefresh key={agentPage.id} agent={agentPage} onReload={reloadTabs} />
          {/* a voice call with them (lib/call.mjs): only the agents settings.json callAgents names */}
          <AgentCall key={`call-${agentPage.id}`} agent={agentPage} group={group.id} />
        </div>
      )}
      {/* Sophia's card and a report he asked to hear, over whichever tab is open */}
      {agentPage && (heard || (head && !inTab())) && <div className="shrink-0 px-4 pt-4 md:px-6">{notes}</div>}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
      <section
        id={agentPage ? 'agent-tab-panel' : undefined}
        role={agentPage ? 'tabpanel' : undefined}
        aria-labelledby={agentPage ? `agent-tab-${tab}` : undefined}
        aria-label={agentPage ? undefined : tx('AI team', 'Đội ngũ AI')}
        // the Conversation tab is the chat on the right; this section holds every other tab
        hidden={Boolean(agentPage) && tab === 'conversation'}
        className={cx(
          '@container shrink-0 overscroll-contain px-4 pb-6 md:px-10 lg:min-h-0 lg:min-w-0 lg:flex-1 lg:overflow-y-auto lg:pb-10',
          side && 'lg:min-w-90',
        )}
      >
        {page !== 'home' && !agentPage && (heard || (head && !inTab())) && <div className="pt-4">{notes}</div>}
        {page === 'person' && talkTo ? (
          <div className="flex h-full min-h-0 flex-col gap-3 pt-4">
            <div className="flex shrink-0 items-center justify-end">
              <button
                type="button"
                onClick={() => askEmma(talkTo)}
                className="flex h-8 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
              >
                {byId.emma && <Mark agent={byId.emma} className="size-5" />}
                {tx('Ask Emma about this', 'Hỏi Emma về việc này')}
              </button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col">
              <Thread key={talkTo.space} space={talkTo.space} label={talkTo.name} uri={talkTo.uri} backLabel={tx('AI team', 'Đội ngũ AI')} onBack={() => setPerson(null)} />
            </div>
          </div>
        ) : page === 'agent' && open ? (
          // One tab of theirs (TABS), each part a card 12px apart, as his AI Team app's are (AnhTuan's Loom, 2026-11-26):
          // Job description (who they are, Model, Thinking, the lines they are told), Documents, Tools (what they can use,
          // read and never do), Calendar (Schedule and their week), Summary (what they hold, Working now, numbers, the jobs
          // chart, Websites, the work table), Sophia's Team summary and Daily update, or Links. The lists read narrower than
          // the boards.
          // relative: each row's sr-only "Handed by" name is absolute, and with no positioned box inside it escaped its
          // scroll and made the page taller than the window (AnhTuan's Loom, 2026-11-02).
          <div className={cx('relative mx-auto flex w-full flex-col gap-3 pt-6', ['todo', 'job', 'tools', 'daily'].includes(tab) ? 'max-w-3xl' : 'max-w-6xl')}>
            {/* their To-do list whole; an item sent now goes in the chat, which their Conversation tab then shows */}
            {tab === 'todo' && (
              <AgentQueue
                key={`todo-${open.id}`}
                whole
                fresh={fresh}
                agent={open.id}
                name={open.name}
                chat={frame.chat}
                count={status?.[open.id]?.queued ?? 0}
                why={status?.[open.id]?.why ?? ''}
                onSend={(q) => {
                  toChat()
                  frameRef.current?.contentWindow?.postMessage({ type: 'hgm-queue-send', ...q } satisfies ToTab, window.location.origin)
                }}
              />
            )}
            {tab === 'job' && <JobPanel agent={open} />}
            {/* his notebooks, OneNote's way, opened on theirs (AnhTuan's Loom of 2026-12-02), over the files he gave them:
                the team's, the same on every tab, then theirs */}
            {tab === 'documents' && <Notebooks key={`notebooks-${open.id}`} agent={open} fresh={fresh} />}
            {tab === 'documents' && <AgentDocs key={`team-docs-${fresh}`} team agent={open} />}
            {tab === 'documents' && <AgentDocs key={`docs-${open.id}-${fresh}`} agent={open} />}
            {tab === 'tools' && <AgentTools key={`tools-${open.id}-${fresh}`} agent={open} />}
            {tab === 'daily' && <DailyUpdate />}
            {/* the Summary page's table (app/summary) as a card, its rows' own inset taken back to the card's */}
            {tab === 'team' && (
              <div className={cardLook}>
                <div className="-mx-3">
                  <DaySummary page title={tx('Team summary', 'Tổng kết đội')} />
                </div>
              </div>
            )}
            {tab === 'calendar' && <AgentSchedule key={`schedule-${open.id}`} agent={open} fresh={fresh} onOpenChat={openReportChat} />}
            {tab === 'links' && <AgentLinks key={`links-${open.id}-${fresh}`} agent={open} prs={reviewList.review?.items ?? []} />}
            {tab === 'summary' && (
          <>
            <AgentHolding
              key={`holding-${open.id}-${fresh}`}
              agent={open}
              now={clock}
              beat={status?.[open.id]?.review ?? 0}
              queued={status?.[open.id]?.queued ?? 0}
              why={status?.[open.id]?.why ?? ''}
              onOpenChat={openReportChat}
            />
            <AgentOverview
              key={`${open.id}-${fresh}`}
              agent={open}
              lines={items?.list ? [...(items.list.handed ?? []), ...items.list.items].map((t) => ({ status: t.status, late: t.late })) : null}
              prs={reviewList.review?.items ?? []}
              chats={chatHistory}
              waiting={Object.values(status ?? {}).reduce((n, s) => n + s.review, 0)}
              working={openDoing && { line: doingLine(openDoing, clock, lang), chat: openDoing.chat }}
              onOpenChat={openReportChat}
              // their Conversation tab with the chats' sidebar shown, the open chat's line (else the first) in focus
              onChats={() => {
                store(CHATS_KEY, '1')
                setHistoryKind('chats')
                toChat()
                requestAnimationFrame(() => (document.querySelector<HTMLElement>('#agent-chats [aria-current]') ?? document.querySelector<HTMLElement>('#agent-chats li button'))?.focus())
              }}
            />
          {/* Handed to and To-do as one table in Untitled UI's "Alternating fills" style (AnhTuan's Loom, 2026-10-31); a
              double-click or Enter on a row opens its details. Under 40rem of panel its rows stack (row, above). Above it
              the layout is fixed, so the table is never wider than the panel: Website and Task share what the other
              columns leave and truncate, as the panel's edges are dragged (AnhTuan's Loom, 2026-11-02). A card (Panel)
              whose table runs to its edges, under a line, as Untitled UI's table cards do. */}
          {items?.list && (
            <Panel
              id="agent-work"
              className="scroll-mt-4"
              title={
                <>
                  {tx(`${open.name}'s work`, `Công việc của ${open.name}`)}{' '}
                  <span className="font-normal text-tertiary">· {(items.list.handed?.length ?? 0) + items.list.items.length}</span>
                </>
              }
              action={
                (open.id === 'olivia' || open.id === 'emma') && (
                  <button type="button" disabled={items.list.writing} onClick={() => loadTodo(open.id, true)} className={cardAction}>
                    {open.id === 'olivia' ? tx('New ideas', 'Ý tưởng mới') : tx('Check now', 'Kiểm tra ngay')}
                  </button>
                )
              }
            >
              {items.list.note && (
                <p role={items.list.writing ? 'status' : undefined} className="text-xs text-tertiary">
                  {todoNoteText(items.list.note, lang)}
                </p>
              )}
              {/* the line under the title is the head row's, or once rows stack (no head row) the first section's */}
              <div className="@container -mx-4 mt-3 -mb-4 overflow-x-auto rounded-b-[1rem]">
                <table className="w-full table-fixed border-collapse text-left @max-[40rem]:block">
                  <thead className="@max-[40rem]:hidden">
                    <tr className="border-t border-secondary text-xs font-semibold text-tertiary">
                      <th scope="col" className="py-3 pr-3 pl-4 font-semibold">{tx('Website', 'Website')}</th>
                      <th scope="col" className="w-28 px-3 py-3 font-semibold">{tx('Status', 'Trạng thái')}</th>
                      <th scope="col" className="px-3 py-3 font-semibold">{tx('Task', 'Công việc')}</th>
                      <th scope="col" className="w-24 px-3 py-3 font-semibold">{tx('Handed by', 'Người giao')}</th>
                      <th scope="col" className="w-36 px-3 py-3 font-semibold">{tx('Progress', 'Tiến độ')}</th>
                      <th scope="col" className="w-18 py-3 pr-2">
                        <span className="sr-only">{tx('Done or remove', 'Xong hoặc xóa')}</span>
                      </th>
                    </tr>
                  </thead>
                  {!!items.list.handed?.length && (
                    <tbody className="@max-[40rem]:block">
                      {sectionRow(tx(`Handed to ${open.name}`, `Đã giao cho ${open.name}`), items.list.handed.length)}
                      {rows(items.list.handed, 'handed')}
                    </tbody>
                  )}
                  <tbody className="@max-[40rem]:block">
                    {sectionRow(open.id === 'olivia' ? tx('To-do and portal ideas', 'Việc cần làm và ý tưởng cổng') : tx('To-do', 'Việc cần làm'), items.list.items.length)}
                    {items.list.items.length === 0 && !items.list.writing && (
                      <tr className="@max-[40rem]:block">
                        <td colSpan={6} className="px-4 py-3 text-sm text-tertiary @max-[40rem]:block">
                          {tx(`Nothing on ${open.name}'s list right now.`, `Hiện không có việc nào trong danh sách của ${open.name}.`)}
                        </td>
                      </tr>
                    )}
                    {rows(items.list.items, 'items')}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
          {current && (
            <JobDialog
              t={current}
              state={current.status ?? ''}
              by={handedBy(current.by, true)}
              name={open.name}
              onAsk={() => {
                setDetail(null)
                ask(open, current)
              }}
              onClose={() => setDetail(null)}
            />
          )}
          {!!items?.list?.reports?.length && (
            <Panel
              title={
                <>
                  {tx('Team reports', 'Báo cáo nhóm')} <span className="font-normal text-tertiary">· {items.list.reports.length}</span>
                </>
              }
            >
              {/* each line's text on the title's edge, its hover 8px out */}
              <div className="-mx-2">
                <Lines
                  rows={items.list.reports}
                  stateOf={(t) => (t.of ? chatState(t.of.agent, t.of.chat) : '')}
                  row={(t) => line(t, { state: t.of ? chatState(t.of.agent, t.of.chat) : '', hint: tx(`Ask ${open.name} about this`, `Hỏi ${open.name} về việc này`) })}
                />
              </div>
            </Panel>
          )}
          {items && !items.list && !items.error && <p className="text-sm text-tertiary">{tx('Loading the to-do…', 'Đang tải việc cần làm…')}</p>}
          {items?.error && <p className="text-sm text-error-primary">{tx('To-do:', 'Việc cần làm:')} {items.error}</p>}
          </>
            )}
          </div>
        ) : page === 'room' && room ? (
          <Decisions room={room} />
        ) : page === 'calendar' ? (
          <TeamCalendar className="pt-6" onOpenChat={openReportChat} />
        ) : (
          <>
          {/* The team as an org chart (AnhTuan's Loom, 2026-10-28): Olivia above him, his adviser; Sophia under him, running
              the team; Emma, Leo and Lucas under her, Lucas a little lower, as he drew it; Luke and Mike under Leo, who
              leads them (AnhTuan, 2026-10-29); Cooper, the design lead, beside him on a line through his face, with Lucy and
              Noah under Cooper, who leads them (AnhTuan, 2026-11-02; the designers sat on that line from his Figma sketch of
              2026-10-30); Ivy, Content Studio, on Sophia's row at her right (AnhTuan in Olivia's chat, 2026-11-24). */}
          {/* the rooms run across the top of Home on every width, as a phone has them (AnhTuan's Loom, 2026-11-10) */}
          <div className="flex shrink-0 flex-col">
            {rooms && (
              <RoomTiles
                rooms={rooms}
                current={room?.id ?? ''}
                channel={channel && !side}
                wide={false}
                small={false}
                onOpen={(r) => openRoom(r)}
                onChannel={openChannel}
                // a room he makes goes first (lib/rooms.mjs createRoom) and opens at once
                onCreate={(body) => changeRooms('POST', { ...body, group: group.id }, (all) => all[0] && openRoom(all[0]))}
              />
            )}
            <div className={cx('mx-auto flex w-full min-w-0 flex-1 flex-col items-center', side ? 'max-w-80 py-4' : 'max-w-140 py-6')}>
              {seat(byId.olivia)}
              <Link className={side ? 'h-4' : 'h-6'} />
              {/* Cooper's face sits lower by half the difference to his, so both centres are on the line; the columns are the
                  ones Emma, Leo and Lucas sit in, so Cooper's team has the room on his left and the line down to Sophia runs on */}
              <div className="relative grid w-full shrink-0 grid-cols-3 items-start justify-items-center">
                <span
                  aria-hidden="true"
                  className={cx('absolute right-1/2 left-[calc(100%/6)] h-px bg-white/20', side ? 'top-6.5' : 'top-9 sm:top-11')}
                />
                <div className={cx('flex flex-col items-center', side ? 'mt-0.5' : 'mt-1 sm:mt-2')}>
                  {seat(byId.jack)}
                  <Link className={side ? 'h-3' : 'h-5'} />
                  <div className={cx('relative grid shrink-0 grid-cols-2', side ? 'w-24' : 'w-36 sm:w-44')}>
                    <span aria-hidden="true" className="absolute top-0 right-1/4 left-1/4 h-px bg-white/20" />
                    {(['ava', 'noah'] as const).map((id) => (
                      <div key={id} className="flex min-w-0 flex-col items-center">
                        <Link className={side ? 'h-3' : 'h-5'} />
                        {seat(byId[id])}
                      </div>
                    ))}
                  </div>
                </div>
                {/* his line down to Sophia runs past Cooper's team */}
                <div className="relative flex flex-col items-center self-stretch">
                  <button
                    type="button"
                    onClick={goHome}
                    aria-label={tx('You: the whole team', 'Anh: toàn bộ đội ngũ')}
                    // relative so his face paints over the line, as the agents' faces do
                    className="relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl p-1 outline-focus-ring focus-visible:outline-2"
                  >
                    <Face
                      src={me?.avatar ?? null}
                      name={me?.name ?? 'AnhTuan'}
                      className={cx('text-2xl ring-4', side ? 'size-11' : 'size-16 sm:size-20', pick || room ? 'ring-transparent' : 'ring-brand')}
                    />
                    <span className="text-sm font-semibold text-primary">{tx('You', 'Anh')}</span>
                  </button>
                  <Link className="flex-1" />
                </div>
              </div>
              <Link className={side ? 'h-4' : 'h-6'} />
              {/* Sophia in the middle column and Ivy in the right one, a line through both faces as through his and Cooper's */}
              <div className="relative grid w-full shrink-0 grid-cols-3 items-start justify-items-center">
                <span
                  aria-hidden="true"
                  className={cx('absolute right-[calc(100%/6)] left-1/2 h-px bg-white/20', side ? 'top-6' : 'top-8 sm:top-9')}
                />
                <div className="col-start-2 flex min-w-0 flex-col items-center">{seat(byId.sophia)}</div>
                <div className="flex min-w-0 flex-col items-center">{seat(byId.ivy)}</div>
              </div>
              <Link className={side ? 'h-4' : 'h-6'} />
              <div className="relative grid w-full grid-cols-3">
                {/* the bar from the first one's centre to the last one's */}
                <span aria-hidden="true" className="absolute top-0 right-[calc(100%/6)] left-[calc(100%/6)] h-px bg-white/20" />
                {(['emma', 'leo', 'lucas'] as const).map((id) => (
                  <div key={id} className="flex flex-col items-center">
                    <Link className={id === 'lucas' ? (side ? 'h-7' : 'h-12') : side ? 'h-4' : 'h-6'} />
                    {seat(byId[id])}
                    {id === 'leo' && (
                      <>
                        <Link className={side ? 'h-3' : 'h-5'} />
                        {/* wider than Leo's column when the roles show: it sits below Emma and Lucas, so it may spread */}
                        <div className={cx('relative grid shrink-0 grid-cols-2', side ? 'w-28' : 'w-80')}>
                          <span aria-hidden="true" className="absolute top-0 right-1/4 left-1/4 h-px bg-white/20" />
                          {(['luke', 'mike'] as const).map((dev) => (
                            <div key={dev} className="flex min-w-0 flex-col items-center">
                              <Link className={side ? 'h-3' : 'h-5'} />
                              {seat(byId[dev])}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                    {/* Felix, the WordPress developer on Lucas's team (AnhTuan in Olivia's chat, 2026-12-01), on a line long
                        enough that he sits below Luke and Mike, whose faces and roles spread into Lucas's column */}
                    {id === 'lucas' && byId.felix && (
                      <>
                        <Link className={side ? 'h-3' : 'h-24 sm:h-32'} />
                        {seat(byId.felix)}
                      </>
                    )}
                  </div>
                ))}
              </div>
              {!side && (
                <ul aria-label={tx('What the dots mean', 'Ý nghĩa các chấm màu')} className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-tertiary">
                  {DOTS.map((d) => (
                    <li key={d.key} className="flex items-center gap-1.5">
                      <span aria-hidden="true" className={cx('size-2 rounded-full', d.color)} />
                      {d.label[lang]}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          </>
        )}
        {/* Pause team and the Review button sat here until AnhTuan's Loom of 2026-11-05, then in the tab row until his Loom
            of 2026-12-02. Needs you and Review sit in the right column from 1024 px (AnhTuan's Loom of 2026-11-27), here
            under the chart below it. */}
        {page === 'home' && notes}
        {page === 'home' && !wide && <NeedsYou onHear={hearAsk} onOpen={openAsk} className="mb-6 w-full shrink-0" />}
        {page === 'home' && !wide && <ReviewList{...reviewList} className="mx-auto w-full max-w-140" />}
        {page === 'home' && <DesignFolder className="mx-auto w-full max-w-140" />}
      </section>
      {side && !agentPage && <Edge label={tx('Resize the chat', 'Đổi kích thước khung chat')} size={CHAT_W} width={chatW} onDrag={dragChat} />}
      <aside
        // on their own screen it is their Conversation tab, the whole width, and hidden under any other tab: never unmounted,
        // so the chat keeps its place and its voice
        id={agentPage ? 'agent-conversation' : undefined}
        role={agentPage ? 'tabpanel' : undefined}
        aria-labelledby={agentPage ? 'agent-tab-conversation' : undefined}
        aria-label={
          agentPage
            ? undefined
            : room && side
              ? tx(`The ${room.name} room`, `Phòng ${room.name}`)
              : side && open
                ? tx(`${open.name}'s chat`, `Đoạn chat của ${open.name}`)
                : channel
                  ? tx('Team channel', 'Kênh nhóm')
                  : wide
                    ? tx('Needs you and Review', 'Cần anh và Duyệt PR')
                    : tx('The team', 'Đội ngũ')
        }
        hidden={Boolean(agentPage) && tab !== 'conversation'}
        // beside a room's Decisions, the team calendar or a DM: unset, half the width, the page on its left the other half;
        // a narrower window takes from the chat once the left is at CHART_MIN, never below CHAT_W's min, and with their
        // chats' sidebar shown (w-56) never below that min beside it
        style={side && !agentPage && chatW ? { flexBasis: chatW } : undefined}
        className={cx(
          'flex w-full min-w-0 flex-col border-t border-secondary lg:min-h-0 lg:shrink-0 lg:border-t-0 lg:border-l',
          agentPage
            ? 'min-h-0 flex-1 lg:shrink lg:border-l-0'
            : side
              ? cx('min-h-0 grow-0 basis-1/2 lg:shrink', !room && open && chatsShown ? 'lg:min-w-[38rem]' : 'lg:min-w-96')
              : 'lg:w-110',
        )}
      >
        {room && side ? (
          <>
            <RoomHeader
              key={room.id}
              room={room}
              busy={busy}
              onChange={changeRooms}
              onGoRound={() => openRoom(room, GO_ROUND)}
              onDeleted={() => {
                setRoomId(null)
                setFrame({ src: '', n: frame.n + 1, chat: '' })
              }}
            />
            <iframe key={frame.n} ref={frameRef} name={ORBIT_FRAME} src={frame.src} title={tx(`The ${room.name} room`, `Phòng ${room.name}`)} className="min-h-0 w-full flex-1 bg-primary" />
          </>
        ) : side && open ? (
          <>
            <div className="flex items-center gap-3 border-b border-secondary px-4 py-3 md:px-6">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => store(CHATS_KEY, chatsShown ? '0' : '1')}
                  aria-expanded={chatsShown}
                  aria-controls="agent-chats"
                  aria-label={chatsShown ? tx(`Hide history with ${open.name}`, `Ẩn lịch sử với ${open.name}`) : tx(`Show history with ${open.name}`, `Hiện lịch sử với ${open.name}`)}
                  title={chatsShown ? tx('Hide history', 'Ẩn lịch sử') : tx('Show history', 'Hiện lịch sử')}
                  className="-ml-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-fg-quaternary outline-focus-ring hover:bg-primary_hover hover:text-fg-secondary focus-visible:outline-2"
                >
                  <LayoutLeft aria-hidden="true" className="size-5" />
                </button>
                {/* their own screen names them in its tab row */}
                {!agentPage && (
                  <p className="min-w-0 truncate text-md font-semibold text-primary">
                    {open.name} <span className="font-normal text-tertiary">· {agentRole(open.id, open.role, lang)}</span>
                  </p>
                )}
                <button
                  type="button"
                  disabled={voice.status !== 'speaking' && (voice.status !== 'idle' || !voice.canPlay)}
                  onClick={() => frameRef.current?.contentWindow?.postMessage({ type: 'hgm-play' } satisfies ToTab, window.location.origin)}
                  className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-secondary"
                >
                  {speaking ? <PauseCircle aria-hidden="true" className="size-5" /> : <PlayCircle aria-hidden="true" className="size-5" />}
                  {speaking ? ui("Pause") : ui("Play")}
                </button>
                {/* Stop (lib/stop.mjs): ends their turn now and their loop work until Start; Start brings it back. */}
                <button
                  type="button"
                  aria-label={stoppedAgents[open.id] ? tx(`Start ${open.name}`, `Bắt đầu ${open.name}`) : tx(`Stop ${open.name}`, `Dừng ${open.name}`)}
                  onClick={() => stopAgent(open.id, !stoppedAgents[open.id])}
                  className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2"
                >
                  {stoppedAgents[open.id] ? tx('Start', 'Bắt đầu') : tx('Stop', 'Dừng')}
                </button>
                {stoppedAgents[open.id] && <span className="shrink-0 text-sm text-tertiary">{ui("Stopped")}</span>}
              </div>
              {busy && (
                <span role="status" className="flex shrink-0 items-center gap-2 text-sm text-tertiary">
                  <span aria-hidden="true" className="size-2 rounded-full bg-busy motion-safe:animate-pulse" />
                  {ui("Thinking…")}
                </span>
              )}
              <button
                type="button"
                onClick={() => choose(open, true)}
                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
              >
                <Plus aria-hidden="true" className="size-4" />
                {ui("New chat")}
              </button>
            </div>
            {/* on their own screen their To-do list sits beside the chat from 1280 px, under it below (AnhTuan in Olivia's
                chat, 2026-12-01: "Conversation with job queue"; his Queue until 2026-12-04), and whole on their To-do tab */}
            <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
            <div className="flex min-h-0 min-w-0 flex-1">
              {/* Their chats (CHATS_KEY), History at the foot of their page until then, newest first by last activity under
                  Toronto day headings, never reordered by where they stand (lib/team-calendar.mjs chatDays; AnhTuan in
                  Olivia's chat, 2026-12-01: "Review and arrange conversation history by time"): a mark for where each
                  stands (Pill's dot while it needs him or works, a check once done, the row dimmed, an empty ring
                  otherwise), the title, its time. A click opens a chat; a double-click opens it and renames it, as its ⋯
                  menu's Rename… does elsewhere (AnhTuan in Olivia's chat, 2026-11-13, with four chats all "Daily
                  review"); the double-click's second click does not load it again. */}
              <nav
                id="agent-chats"
                hidden={!chatsShown}
                aria-label={tx(`History with ${open.name}`, `Lịch sử với ${open.name}`)}
                className="flex w-64 shrink-0 flex-col overflow-hidden border-r border-secondary"
              >
                <div role="group" aria-label={ui("History type")} className="flex shrink-0 gap-1 border-b border-secondary p-2">
                  {(['chats', 'calls'] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      aria-pressed={historyKind === kind}
                      onClick={() => setHistoryKind(kind)}
                      className={cx('flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold outline-focus-ring focus-visible:outline-2', historyKind === kind ? 'bg-secondary text-primary' : 'text-tertiary hover:bg-primary_hover hover:text-secondary')}
                    >
                      {kind === 'chats' ? ui("Chats") : ui("Calls")}
                      <span className="font-normal tabular-nums">· {kind === 'chats' ? chatHistory.length : callHistory.length}</span>
                    </button>
                  ))}
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
                <h2 className="sr-only">{historyKind === 'calls' ? ui("Call history") : ui("Chat history")}</h2>
                {shownHistory.length === 0 && <p className="mt-3 px-2 text-sm text-tertiary">{historyKind === 'calls' ? tx(`No calls with ${open.name} yet.`, `Chưa có cuộc gọi với ${open.name}.`) : tx(`No chats with ${open.name} yet.`, `Chưa có chat với ${open.name}.`)}</p>}
                {chatDays(shownHistory).map((d) => (
                  <div key={d.day} className="mt-3">
                    <h3 className="px-2 text-xs font-medium text-quaternary">{chatDayLabel(d.day, d.label, lang)}</h3>
                    <ul className="mt-1 flex flex-col gap-0.5">
                      {d.chats.map((c) => {
                        const state = chatState(open.id, c.id)
                        const here = frame.chat === c.id
                        return (
                          <li key={c.id} className={cx(state === 'done' && 'opacity-60')}>
                            <button
                              type="button"
                              onClick={(e) => e.detail < 2 && show(`/?chat=${c.id}`, c.id, open.id)}
                              onDoubleClick={() => setRenaming(c)}
                              aria-current={here ? 'true' : undefined}
                              title={tx(`${c.title || "Untitled"}, ${ago(c.updatedAt)}, double-click to rename`, `${c.title || "Chưa đặt tên"}, ${ago(c.updatedAt)}, bấm đúp để đổi tên`)}
                              className={cx(
                                'flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-sm text-secondary outline-focus-ring hover:bg-primary_hover hover:text-secondary_hover focus-visible:outline-2',
                                here && 'bg-secondary text-secondary_hover hover:bg-secondary_hover',
                              )}
                            >
                              <span aria-hidden="true" className="flex size-3 shrink-0 items-center justify-center">
                                {c.call ? <Phone className="size-3 text-fg-quaternary" /> : state === "done" ? (
                                  <Check className="size-3 text-fg-quaternary" />
                                ) : (
                                  <span className={cx('size-2 rounded-full', state ? PILL[state].dot : 'border border-fg-quaternary')} />
                                )}
                              </span>
                              <span className="min-w-0 flex-1 truncate">{c.title || ui("Untitled")}</span>
                              <span className="shrink-0 text-xs text-quaternary tabular-nums">
                                <span className="sr-only">, </span>
                                {c.time}
                              </span>
                              {state && <span className="sr-only">, {PILL[state].label[readLang()]}</span>}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
                </div>
              </nav>
              {renaming && <RenameChat chat={renaming} onClose={() => setRenaming(null)} />}
              <iframe key={frame.n} ref={frameRef} name={ORBIT_FRAME} src={frame.src} title={tx(`Chat with ${open.name}`, `Chat với ${open.name}`)} className="min-w-0 flex-1 bg-primary" />
            </div>
            {agentPage && (
              // the AI Team app's right column: its cards on a light grey well, 12px in (its rail.jsx AgentRail)
              <div className="shrink-0 overflow-y-auto overscroll-contain border-t border-secondary bg-zinc-100/60 p-3 max-xl:max-h-[40%] xl:w-80 xl:border-t-0 xl:border-l dark:bg-zinc-950">
                <AgentQueue
                  key={`queue-${open.id}`}
                  fresh={fresh}
                  agent={open.id}
                  name={open.name}
                  chat={frame.chat}
                  count={status?.[open.id]?.queued ?? 0}
                  why={status?.[open.id]?.why ?? ''}
                  onSend={(q) => frameRef.current?.contentWindow?.postMessage({ type: 'hgm-queue-send', ...q } satisfies ToTab, window.location.origin)}
                />
              </div>
            )}
            </div>
          </>
        ) : channel ? (
          <div id="team-channel" className="flex min-h-0 flex-1 flex-col">
            <ChannelFeed lines={lines} onOpenChat={openLineChat} onSummarize={summarize} />
          </div>
        ) : wide ? (
          // what waits on him, then the PRs to review (AnhTuan's Loom of 2026-11-27: "I don't see myself using this column,
          // can you bring all these to the right"), in place of The team list with each one's job, which their own page
          // keeps; a phone has no agent page, so the list stays at its foot
          <div className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto overscroll-contain px-4 py-4 md:px-6">
            <NeedsYou compact onHear={hearAsk} onOpen={openAsk} />
            <ReviewList {...reviewList} />
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-6">
            <h2 className="text-md font-semibold text-primary">{ui("The team")}</h2>
            <ul className="mt-3 flex flex-col gap-1">
              {AGENTS.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => go(a)}
                    className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-2 py-2.5 text-left outline-focus-ring hover:bg-primary_hover focus-visible:outline-2"
                  >
                    <Mark agent={a} className="size-9 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold text-primary">{a.name}</span>
                        <span className="truncate text-xs text-tertiary">{a.role}</span>
                      </span>
                      <span className="mt-0.5 block text-sm text-secondary">{a.about}</span>
                    </span>
                  </button>
                  <Job agent={a} className="pr-2 pb-2 pl-14" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
      </div>
      </div>
    </div>
  )
}
