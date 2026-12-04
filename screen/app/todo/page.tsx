'use client'

import { useT, agoText, readLang } from '@/lib/i18n'
import { useEffect, useRef, useState } from 'react'
import { Check, CheckDone01, PauseCircle, PlayCircle, XClose } from '@untitledui/icons'
import { Mark } from '@/components/agent-orbit'
import { DraftCard, type Proposal as ChatProposal } from '@/components/draft-card'
import { FixCard } from '@/components/fix-card'
import { PushCard } from '@/components/push-card'
import { StepCard } from '@/components/step-card'
import { CommandCard, type CommandProposal } from '@/components/command-card'
import { groupLabel, isAgents } from '@/components/group-icon'
import { useWide } from '@/components/team-orbit'
import { AutoStatus, DoneFold, HoldLine, Line, RefreshButton, autoItem, useTodo, type Auto, type Item } from '@/components/todo-column'
import { AGENTS, PROJECTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { ORBIT_FRAME, inTab, toRow, type ToRow, type ToTab } from '@/lib/frame'
import { useLibrary } from '@/lib/use-library'

const ago = (iso: string) => agoText(iso, readLang())

const ROW = 'min-w-0 flex-1 cursor-pointer rounded-lg py-0.5 text-left outline-focus-ring focus-visible:outline-2'

// An agent's tab, grouped by the project each line is about (lib/agents.mjs PROJECTS order, the portal first), then
// client sites by name, then Other (AnhTuan's Loom, 2026-10-28: "can I see which he is working on").
const RANK = PROJECTS.map(([name]) => name)
function byProject(list: Item[]): [string, Item[]][] {
  const groups = new Map<string, Item[]>()
  for (const i of list) groups.set(i.project || 'Other', [...(groups.get(i.project || 'Other') ?? []), i])
  const rank = (name: string) => (name === 'Other' ? 999 : RANK.includes(name) ? RANK.indexOf(name) : 100)
  return [...groups].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
}

// The panel's two tabs when no line is open (AnhTuan's Loom, 2026-10-28): his day in Google Calendar, and his Asana
// work for today with its filters. Each is the screen's own page in a frame, which shows only its content (lib/frame.ts).
const TABS = [
  { id: 'calendar', label: 'Calendar', src: '/calendar?mode=schedule' },
  { id: 'asana', label: 'Asana', src: '/asana?view=today' },
] as const

/**
 * His to-do from the AI team, one column (AnhTuan's Loom, 2026-10-28: "I should have my own to-do list"): what each
 * agent's last reply needs from him, cards waiting for his Run or Send, and Emma's messages for him (lib/todo.mjs). Each
 * line has the agent's face, the part to act on highlighted, and a Play that reads it in their voice. On a wide screen
 * the right side shows today's Calendar and Asana, and a line slides that agent's chat in there instead of leaving the
 * page (Looms of 2026-10-28: "it should just open a window right here, a slide"); Emma's ask her about it, as on the AI
 * page. A phone opens the chat as its own page.
 */
export default function TodoPage() {
  const { t: ui } = useT()
  // `auto`: code changes that ran on their own (lib/todo.mjs myAuto); `order`: Sophia's (lib/priorities.mjs)
  const { items, setItems, done, auto, order, check, error, setError, refresh } = useTodo()
  const [who, setWho] = useState('all') // the tab: Sophia's order, or one agent's lines
  const { groups, chats } = useLibrary()
  const ai = groups.find((g) => isAgents(groupLabel(g.name)))
  const wide = useWide()
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('calendar')
  const [open, setOpen] = useState<{ item: Item; src: string; n: number } | null>(null)
  const chatFrame = useRef<HTMLIFrameElement>(null)
  const frames = useRef<(HTMLIFrameElement | null)[]>([])
  const [busy, setBusy] = useState(false)
  const [voice, setVoice] = useState({ status: 'idle', paused: false, canPlay: false })

  // The chat each agent last had open in the panel, as its page reports it (hgm-chat): a new one is not in the library
  // until its first reply is saved.
  const kept = useRef<Record<string, string>>({})
  const href = (i: Item, at = chats.find((c) => c.agent === i.agent)?.id) => {
    if (!i.ask) return i.chat ? `/?chat=${i.chat}` : ai ? `/groups/${ai.id}` : '/'
    return `${at ? `/?chat=${at}&` : `/?${ai ? `group=${ai.id}&` : ''}agent=${i.agent}&`}ask=${encodeURIComponent(i.ask)}`
  }
  const show = (i: Item) => {
    if (open?.item.key === i.key) return // pressed again: Emma's ask is not sent twice
    setBusy(false)
    setVoice({ status: 'idle', paused: false, canPlay: false })
    setOpen((o) => ({ item: i, src: href(i, kept.current[i.agent] || undefined), n: (o?.n ?? 0) + 1 }))
  }

  // The frames talk to this page as if it were the tab row (lib/frame.ts), as on the AI page.
  const openAgent = useRef('')
  useEffect(() => {
    openAgent.current = open?.item.agent ?? ''
  }, [open])
  useEffect(() => {
    const listen = (e: MessageEvent<ToRow>) => {
      if (e.origin !== window.location.origin) return
      const fromChat = !!chatFrame.current && e.source === chatFrame.current.contentWindow
      if (!fromChat && !frames.current.some((f) => f?.contentWindow === e.source)) return
      const m = e.data
      if (m?.type === 'hgm-open' || m?.type === 'hgm-home') {
        if (inTab()) toRow(m)
        else window.location.href = m.url
      } else if (!fromChat) return
      else if (m?.type === 'hgm-voice') setVoice({ status: m.status, paused: m.paused, canPlay: m.canPlay })
      else if (m?.type === 'hgm-busy') setBusy(m.busy)
      else if ((m?.type === 'hgm-chat' || m?.type === 'hgm-reply') && openAgent.current) kept.current[openAgent.current] = m.chat
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [])

  // One line read aloud in its agent's voice (app/api/tts), or Sophia's line in hers; pressing it again, or another,
  // stops it.
  const audio = useRef<HTMLAudioElement | null>(null)
  const readSeq = useRef(0)
  const [reading, setReading] = useState('')
  const read = async (key: string, text: string, agent: string) => {
    const seq = ++readSeq.current
    audio.current?.pause()
    if (reading === key) return setReading('')
    setReading(key)
    const done = () => seq === readSeq.current && setReading('')
    try {
      const r = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 1000), agent }),
      })
      if (!r.ok) throw new Error(await r.text())
      const url = URL.createObjectURL(await r.blob())
      if (seq !== readSeq.current) return URL.revokeObjectURL(url)
      const a = new Audio(url)
      audio.current = a
      a.onended = () => (URL.revokeObjectURL(url), done())
      await a.play()
    } catch {
      done()
    }
  }
  useEffect(() => () => audio.current?.pause(), [])

  const agent = open ? AGENTS.find((a) => a.id === open.item.agent) : null
  /**
   * His tick or cross on a line, or on one of Sophia's steps (all its lines): puts it away on every list, and Emma is told
   * (lib/dismissed.mjs; AnhTuan's Loom, 2026-10-28: "control of the to-do list ... check button ... delete icon").
   */
  const putAway = async (keys: string[], text: string, done: boolean) => {
    const r = await Promise.all(
      keys.map((key) => fetch('/api/todo/dismiss', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, text, done }) })),
    ).catch(() => null)
    if (!r || r.some((x) => !x.ok)) return setError('Could not take it off the list. Try again.')
    setItems((cur) => cur?.filter((i) => !keys.includes(i.key)) ?? cur)
  }
  const tools = (keys: string[], text: string) => (
    <span className="flex shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
      {(
        [
          ['Done', Check, 'hover:text-fg-success-primary'],
          ['Remove', XClose, 'hover:text-error-primary'],
        ] as const
      ).map(([label, Icon, hover]) => (
        <button
          key={label}
          type="button"
          onClick={() => putAway(keys, text, label === 'Done')}
          aria-label={`${ui(label, label === "Remove" ? "Bỏ khỏi danh sách" : undefined)}: ${text.slice(0, 80)}`}
          title={label === 'Done' ? ui('Done') : ui('Remove from the list', 'Bỏ khỏi danh sách')}
          className={cx('flex size-8 cursor-pointer items-center justify-center rounded-lg text-tertiary outline-focus-ring hover:bg-white/8 focus-visible:outline-2', hover)}
        >
          <Icon aria-hidden="true" className="size-4" />
        </button>
      ))}
    </span>
  )
  // The card itself under its line, so Run or Send is one tap here instead of lost up a chat (AnhTuan's Loom, 2026-10-28:
  // "if the card keeps missing in the chat ... should we have a card right under my to-do list").
  const cards = (list: Item[]) =>
    list.map(
      (i) =>
        i.proposal && (
          <div key={`${i.key}-card`} className="pr-3 pb-3 pl-14">
            {'kind' in i.proposal && i.proposal.kind === 'fix' ? (
              <FixCard session="" chat={i.chat} proposal={i.proposal} />
            ) : 'pr' in i.proposal ? (
              <PushCard session="" chat={i.chat} proposal={i.proposal} />
            ) : 'step' in i.proposal ? (
              <StepCard session="" chat={i.chat} proposal={i.proposal} />
            ) : 'command' in i.proposal ? (
              <CommandCard session="" chat={i.chat} proposal={i.proposal as unknown as CommandProposal} />
            ) : (
              <DraftCard session="" chat={i.chat} proposal={i.proposal as ChatProposal} />
            )}
          </div>
        ),
    )
  const row = (i: Item) => {
    const a = AGENTS.find((x) => x.id === i.agent)
    const body = (
      <>
        <span className="flex items-baseline gap-2">
          <span className="text-sm font-semibold text-primary">{i.name}</span>
          {i.at && <span className="text-xs text-tertiary">{ago(i.at)}</span>}
        </span>
        <Line i={i} />
        <HoldLine text={i.holds} className="mt-1" />
      </>
    )
    return (
      <li key={i.key}>
        <div className={cx('group flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-primary_hover', open?.item.key === i.key && 'bg-primary_hover')}>
          {a && <Mark agent={a} className="mt-0.5 size-8 shrink-0" />}
          {wide ? (
            <button type="button" onClick={() => show(i)} aria-current={open?.item.key === i.key ? 'true' : undefined} className={ROW}>
              {body}
            </button>
          ) : (
            <a href={href(i)} data-own-tab className={ROW}>
              {body}
            </a>
          )}
          {tools([i.key], i.text)}
          <button
            type="button"
            onClick={() => read(i.key, i.text, i.agent)}
            aria-label={reading === i.key ? ui('Stop reading', 'Dừng đọc') : ui(`Read it to me in ${i.name}'s voice`, `Đọc bằng giọng ${i.name}`)}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-tertiary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2"
          >
            {reading === i.key ? <PauseCircle aria-hidden="true" className="size-5" /> : <PlayCircle aria-hidden="true" className="size-5" />}
          </button>
        </div>
        {cards([i])}
      </li>
    )
  }
  const speaking = voice.status === 'speaking' && !voice.paused
  // A card that holds its agent's own work goes first, with why under it (lib/todo.mjs `holds`; Olivia's daily review,
  // 2026-11-16), out of Sophia's order and the rest.
  const free = (items ?? []).filter((i) => !i.holds)
  // Sophia's groups with the lines still on the list, in her order; lines that came after her order go below them.
  const byKey = new Map(free.map((i) => [i.key, i]))
  const ranked = (order?.groups ?? [])
    .map((g) => ({ ...g, items: g.keys.map((k) => byKey.get(k)).filter((i): i is Item => !!i) }))
    .filter((g) => g.items.length)
  const placed = new Set(ranked.flatMap((g) => g.items.map((i) => i.key)))
  const rest = free.filter((i) => !placed.has(i.key))
  // One tab per agent with lines here, his order first (AnhTuan's Loom, 2026-10-28: "group everything of Leo in one tab
  // ... if you have a new one, just add it to the Lucas group"). A tab whose lines are all gone falls back to the order.
  const people = AGENTS.filter((a) => (items ?? []).some((i) => i.agent === a.id))
  const whose = people.some((a) => a.id === who) ? who : 'all'
  const held = (items ?? []).filter((i) => i.holds && (whose === 'all' || i.agent === whose))
  const shown = whose === 'all' ? rest : free.filter((i) => i.agent === whose)
  const autoShown = whose === 'all' ? auto : auto.filter((a) => a.agent === whose)
  // A code change that ran on its own: its maker, what it changed, its status and PR; a tap opens the chat it ran in.
  const autoRow = (x: Auto) => {
    const a = AGENTS.find((y) => y.id === x.agent)
    const i = autoItem(x)
    const body = (
      <>
        <span className="flex items-baseline gap-2">
          <span className="text-sm font-semibold text-primary">{x.name}</span>
          <span className="text-xs text-tertiary">{ago(x.at)}</span>
        </span>
        <span className="block text-sm text-tertiary">{x.text}</span>
      </>
    )
    return (
      <li key={x.key} className={cx('flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-primary_hover', open?.item.key === x.key && 'bg-primary_hover')}>
        {a && <Mark agent={a} className="mt-0.5 size-8 shrink-0" />}
        <span className="min-w-0 flex-1">
          {wide ? (
            <button type="button" onClick={() => show(i)} aria-current={open?.item.key === x.key ? 'true' : undefined} className={cx(ROW, 'block w-full')}>
              {body}
            </button>
          ) : (
            <a href={href(i)} data-own-tab className={cx(ROW, 'block')}>
              {body}
            </a>
          )}
          <AutoStatus a={x} />
        </span>
      </li>
    )
  }
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        <header className="flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-1 px-6 pt-8 pb-4 md:px-10">
          <CheckDone01 aria-hidden="true" className="size-6 text-fg-quaternary" />
          <h1 className="text-display-xs font-semibold text-primary">{ui("My to-do")}</h1>
          {items && <span className="text-md text-tertiary">{items.length}</span>}
          <RefreshButton check={check} onTap={refresh} />
        </header>
        <div className="max-w-3xl px-3 pb-10 md:px-7">
          {error && <p className="px-3 text-sm text-error-primary">{ui(error)}</p>}
          {!items && !error && <p className="px-3 text-sm text-tertiary">{ui("Loading…")}</p>}
          {people.length > 1 && (
            <div role="tablist" aria-label={ui("Whose lines")} className="flex flex-wrap gap-1.5 px-3 pb-3">
              {[{ id: 'all', label: ranked.length ? "Sophia's order" : 'All', n: items?.length ?? 0 }, ...people.map((a) => ({ id: a.id, label: a.name, n: (items ?? []).filter((i) => i.agent === a.id).length, agent: a }))].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={whose === t.id}
                  onClick={() => setWho(t.id)}
                  className={cx(
                    'flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold outline-focus-ring focus-visible:outline-2',
                    whose === t.id ? 'bg-secondary text-primary' : 'text-tertiary hover:bg-primary_hover hover:text-secondary',
                  )}
                >
                  {'agent' in t && t.agent && <Mark agent={t.agent} className="size-5" />}
                  {ui(t.label)}
                  <span className="font-normal text-tertiary">{t.n}</span>
                </button>
              ))}
            </div>
          )}
          {/* two groups (AnhTuan's Loom, 2026-11-02): what waits for his Run, Push live or Send, then what ran on its own */}
          {items && (
            <h2 className="px-3 pt-1 pb-2 text-sm font-semibold text-primary">
              {ui("Needs you")} <span className="font-normal text-tertiary">· {whose === 'all' ? items.length : held.length + shown.length}</span>
            </h2>
          )}
          {items?.length === 0 && <p className="px-3 text-sm text-tertiary">{ui("Nobody on the AI team is waiting on you.")}</p>}
          {held.length > 0 && <ul className="mb-2 flex flex-col gap-0.5">{held.map(row)}</ul>}
          {whose === 'all' && order?.working && (
            <p role="status" className="px-3 pb-2 text-sm text-tertiary">
              {ui("Sophia is putting these in order…")}
            </p>
          )}
          {whose === 'all' && order?.error && !order.working && <p className="px-3 pb-2 text-sm text-error-primary">{order.error}</p>}
          {whose === 'all' && ranked.length > 0 && (
            <ol className="flex flex-col gap-0.5">
              {ranked.map((g, n) => {
                const key = g.keys.join(' ')
                const faces = [...new Set(g.items.map((i) => i.agent))].map((id) => AGENTS.find((a) => a.id === id)).filter((a) => !!a)
                const body = (
                  <>
                    <span className="flex items-center gap-2">
                      <span className="flex -space-x-1.5">
                        {faces.map((a) => (
                          <Mark key={a.id} agent={a} className="size-5 ring-2 ring-[color:var(--color-bg-primary)]" />
                        ))}
                      </span>
                      <span className="text-xs text-tertiary">{faces.map((a) => a.name).join(' · ')}</span>
                    </span>
                    <span className="mt-1 block text-sm">
                      <mark className="rounded bg-[#f5b83d]/15 px-1 py-0.5 font-medium text-primary box-decoration-clone">{g.title}</mark>
                    </span>
                    <span className="mt-0.5 block text-xs text-tertiary">
                      {g.why}
                      {g.items.length > 1 && ui(` · ${g.items.length} lines, one job`, ` · ${g.items.length} mục, một việc`)}
                    </span>
                  </>
                )
                return (
                  <li key={key}>
                    {n === 0 && <h2 className="px-3 pt-1 pb-1 text-xs font-semibold text-tertiary">{ui("Sophia's order · do first")}</h2>}
                    {n === 3 && <h2 className="px-3 pt-3 pb-1 text-xs font-semibold text-tertiary">{ui("After that")}</h2>}
                    <div
                      className={cx(
                        'group flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-primary_hover',
                        open && g.keys.includes(open.item.key) && 'bg-primary_hover',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cx(
                          'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                          n < 3 ? 'bg-brand-solid text-primary_on-brand' : 'bg-secondary text-secondary',
                        )}
                      >
                        {n + 1}
                      </span>
                      {wide ? (
                        <button type="button" onClick={() => show(g.items[0])} className={ROW}>
                          {body}
                        </button>
                      ) : (
                        <a href={href(g.items[0])} data-own-tab className={ROW}>
                          {body}
                        </a>
                      )}
                      {tools(g.keys, `${g.title}: ${g.why}`)}
                      <button
                        type="button"
                        onClick={() => read(key, `${g.title}. ${g.why}`, 'sophia')}
                        aria-label={reading === key ? ui('Stop reading', 'Dừng đọc') : ui("Read it to me in Sophia's voice", "Đọc bằng giọng Sophia")}
                        className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-tertiary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2"
                      >
                        {reading === key ? <PauseCircle aria-hidden="true" className="size-5" /> : <PlayCircle aria-hidden="true" className="size-5" />}
                      </button>
                    </div>
                    {cards(g.items)}
                  </li>
                )
              })}
            </ol>
          )}
          {whose === 'all' && ranked.length > 0 && rest.length > 0 && (
            <h2 className="px-3 pt-4 pb-1 text-xs font-semibold text-tertiary">{ui("Came in after Sophia's order")}</h2>
          )}
          {(whose === 'all' ? ([['', shown]] as [string, Item[]][]) : byProject(shown)).map(([project, list]) => (
            <div key={project || 'all'}>
              {project && (
                <h2 className="px-3 pt-3 pb-1 text-xs font-semibold text-tertiary">
                  {ui(project)} <span className="font-normal">· {list.length}</span>
                </h2>
              )}
              <ul className="flex flex-col gap-0.5">{list.map(row)}</ul>
            </div>
          ))}
          {autoShown.length > 0 && (
            <section aria-label={ui("Done on its own")} className="mt-6 border-t border-secondary pt-4">
              <h2 className="px-3 pb-2 text-sm font-semibold text-primary">
                {ui("Done on its own")} <span className="font-normal text-tertiary">· {autoShown.length}</span>
              </h2>
              <ul className="flex flex-col gap-0.5">{autoShown.map(autoRow)}</ul>
            </section>
          )}
          <DoneFold list={whose === 'all' ? done : done.filter((d) => d.agent === whose)} className="mt-6 px-1" />
        </div>
      </main>
      {wide && (
        <aside aria-label={open ? `${open.item.name}'s chat` : ui("Today")} className="flex min-h-0 w-1/2 shrink-0 flex-col border-l border-secondary">
          {open && (
            <div key={open.n} className="hgm-slide-in flex min-h-0 flex-1 flex-col">
              <div className="flex items-center gap-3 border-b border-secondary px-4 py-3 md:px-6">
                {agent && <Mark agent={agent} className="size-8 shrink-0" />}
                <p className="min-w-0 flex-1 truncate text-md font-semibold text-primary">
                  {open.item.name} {agent && <span className="font-normal text-tertiary">· {agent.role}</span>}
                </p>
                {busy && (
                  <span role="status" className="flex shrink-0 items-center gap-2 text-sm text-tertiary">
                    <span aria-hidden="true" className="size-2 rounded-full bg-busy motion-safe:animate-pulse" />
                    {ui("Thinking…")}
                  </span>
                )}
                <button
                  type="button"
                  disabled={voice.status !== 'speaking' && (voice.status !== 'idle' || !voice.canPlay)}
                  onClick={() => chatFrame.current?.contentWindow?.postMessage({ type: 'hgm-play' } satisfies ToTab, window.location.origin)}
                  className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-secondary"
                >
                  {speaking ? <PauseCircle aria-hidden="true" className="size-5" /> : <PlayCircle aria-hidden="true" className="size-5" />}
                  {speaking ? ui("Pause") : ui("Play")}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(null)}
                  aria-label={ui("Close the chat")}
                  className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-tertiary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2"
                >
                  <XClose aria-hidden="true" className="size-5" />
                </button>
              </div>
              <iframe ref={chatFrame} name={ORBIT_FRAME} src={open.src} title={ui(`Chat with ${open.item.name}`, `Chat với ${open.item.name}`)} className="min-h-0 w-full flex-1 bg-primary" />
            </div>
          )}
          {/* kept loaded under an open chat, so closing it is instant and Asana keeps its place */}
          <div className={cx('min-h-0 flex-1 flex-col', open ? 'hidden' : 'flex')}>
            <div role="tablist" aria-label={ui("Today")} className="flex gap-1 border-b border-secondary px-4 py-2 md:px-6">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={cx(
                    'cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold outline-focus-ring focus-visible:outline-2',
                    tab === t.id ? 'bg-secondary text-primary' : 'text-tertiary hover:bg-primary_hover hover:text-secondary',
                  )}
                >
                  {ui(t.label)}
                </button>
              ))}
            </div>
            {TABS.map((t, n) => (
              <iframe
                key={t.id}
                ref={(f) => {
                  frames.current[n] = f
                }}
                name={ORBIT_FRAME}
                src={t.src}
                title={ui(t.label)}
                role="tabpanel"
                className={cx('min-h-0 w-full flex-1 bg-primary', tab !== t.id && 'hidden')}
              />
            ))}
          </div>
        </aside>
      )}
    </div>
  )
}
