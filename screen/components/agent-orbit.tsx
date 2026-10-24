'use client'

import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Calendar, Code02, CodeBrowser, Lightbulb02, MessageSmileCircle, PauseCircle, PlayCircle, Plus } from '@untitledui/icons'
import { FOLDER_HEX } from '@/components/group-icon'
import { Face, useWide } from '@/components/team-orbit'
import { AGENTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { ORBIT_FRAME, inTab, toRow, type ToRow, type ToTab } from '@/lib/frame'
import type { ChatItem, Group } from '@/lib/use-library'

type Agent = (typeof AGENTS)[number]

/** Each agent's mark: an icon for the job on one of Figma's folder colours (group-icon.tsx). */
const LOOK: Record<string, { Icon: typeof Calendar; color: string }> = {
  sophia: { Icon: Calendar, color: FOLDER_HEX.lavender },
  lucas: { Icon: Code02, color: FOLDER_HEX.sky },
  leo: { Icon: CodeBrowser, color: FOLDER_HEX.sage },
  emma: { Icon: MessageSmileCircle, color: FOLDER_HEX.pink },
  olivia: { Icon: Lightbulb02, color: FOLDER_HEX.yellow },
}

function Mark({ agent, className }: { agent: Agent; className: string }) {
  const { Icon, color } = LOOK[agent.id]
  return (
    <span aria-hidden="true" style={{ background: color }} className={cx('flex items-center justify-center rounded-full text-black/70', className)}>
      <Icon className="size-1/2" />
    </span>
  )
}

/** The agent's job description (lib/agents.mjs), folded: the same lines the agent is told. */
function Job({ agent, className }: { agent: Agent; className?: string }) {
  return (
    <details className={cx('group text-sm text-secondary', className)}>
      <summary className="cursor-pointer rounded text-xs font-semibold text-tertiary outline-focus-ring hover:text-secondary focus-visible:outline-2">
        Job description
      </summary>
      <p className="mt-2 text-xs text-tertiary">Reports to {agent.reportsTo}</p>
      <ul className="mt-1.5 list-disc space-y-1 pl-5">
        {agent.duties.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-tertiary">
        Reads {agent.reads.join(', ')}. Never {agent.never.map((n) => n[0].toLowerCase() + n.slice(1)).join(' ')}
      </p>
    </details>
  )
}

/** The agent's latest chat in this group (a new one joins at the top), else a new chat with them that joins it. */
const chatUrl = (a: Agent, group: Group, chats: ChatItem[], fresh = false) => {
  const chat = fresh ? null : chats.find((c) => c.agent === a.id)
  return chat ? `/?chat=${chat.id}` : `/?group=${group.id}&agent=${a.id}`
}

/**
 * AnhTuan's AI team around him (Loom "Team Roles and Workflow Setup", 2026-10-24), laid out like the TEAM orbit: Sophia,
 * Lucas, Leo, Emma and Olivia, each a Claude chat with their job (lib/agents.mjs). On a wide screen the picked agent's
 * chat sits on the right; a phone opens it as its own page.
 */
export function AgentOrbit({ group, chats, loaded }: { group: Group; chats: ChatItem[]; loaded: boolean }) {
  const [me, setMe] = useState<{ name: string; avatar: string | null } | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  // Set only when an agent or New chat is pressed, so a chats refresh (a new chat joining the group) cannot reload it.
  const [frame, setFrame] = useState({ src: '', n: 0 })
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [busy, setBusy] = useState(false)
  const [voice, setVoice] = useState({ status: 'idle', paused: false, canPlay: false })
  const wide = useWide()
  const open = AGENTS.find((a) => a.id === pick) ?? null

  // His photo, from the TEAM orbit's last Chat read; his initial until then, or for good if Chat is down.
  useEffect(() => {
    fetch('/api/gchat/team')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j?.me && setMe(j.me))
      .catch(() => {})
  }, [])

  const choose = (a: Agent, fresh = false) => {
    setPick(a.id)
    setBusy(false)
    setVoice({ status: 'idle', paused: false, canPlay: false })
    setFrame((f) => ({ src: chatUrl(a, group, chats, fresh), n: f.n + 1 }))
  }
  // He talks mostly to Sophia (AnhTuan, 2026-10-24), so a wide screen opens her chat once the chats are known; pressing
  // his own photo still shows the whole team.
  const greeted = useRef(false)
  useEffect(() => {
    if (!loaded || !wide || greeted.current) return
    greeted.current = true
    choose(AGENTS[0])
  }) // every render until it has run once: loaded and wide can each come late

  // Agents are links, so a phone (or a middle click) opens the chat as its own page; a wide screen keeps it beside the orbit.
  const onPick = (a: Agent) => (e: MouseEvent) => {
    if (!wide || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    choose(a)
  }

  // The chat page in the frame talks to its parent as if it were the tab row (lib/frame.ts), as in the TEAM orbit.
  useEffect(() => {
    const listen = (e: MessageEvent<ToRow>) => {
      if (e.origin !== window.location.origin || !frameRef.current || e.source !== frameRef.current.contentWindow) return
      const m = e.data
      if (m?.type === 'hgm-voice') setVoice({ status: m.status, paused: m.paused, canPlay: m.canPlay })
      else if (m?.type === 'hgm-busy') setBusy(m.busy)
      else if (m?.type === 'hgm-open' || m?.type === 'hgm-home') {
        if (inTab()) toRow(m)
        else window.location.href = m.url
      }
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [])

  const speaking = voice.status === 'speaking' && !voice.paused

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <section aria-label="AI team" className="shrink-0 px-4 pb-6 md:px-10 lg:min-h-0 lg:min-w-0 lg:flex-1 lg:overflow-y-auto lg:pb-10">
        {/* my-8: a seat is centred on its circle's spot, and its name and role hang below it, so the top one reaches past the box */}
        <div className={cx('relative mx-auto my-8 aspect-square w-full transition-[max-width] duration-300', open && wide ? 'max-w-100' : 'max-w-140')}>
          <button
            type="button"
            onClick={() => setPick(null)}
            aria-label="You: the whole team"
            className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center gap-2 rounded-xl p-1 outline-focus-ring focus-visible:outline-2"
          >
            <Face
              src={me?.avatar ?? null}
              name={me?.name ?? 'AnhTuan'}
              className={cx('size-20 text-2xl ring-4 sm:size-24', pick ? 'ring-transparent' : 'ring-brand')}
            />
            <span className="text-sm font-semibold text-primary">You</span>
          </button>
          {AGENTS.map((a, i) => {
            const angle = (i / AGENTS.length) * 2 * Math.PI - Math.PI / 2
            return (
              <a
                key={a.id}
                href={chatUrl(a, group, chats)}
                onClick={onPick(a)}
                aria-current={pick === a.id ? 'true' : undefined}
                aria-label={`${a.name}, ${a.role}`}
                style={{ left: `${50 + 40 * Math.cos(angle)}%`, top: `${50 + 40 * Math.sin(angle)}%` }}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 rounded-xl p-1 outline-focus-ring focus-visible:outline-2"
              >
                <Mark
                  agent={a}
                  className={cx('size-14 ring-3 transition-all duration-200 ease-out sm:size-18', pick === a.id ? 'ring-brand' : 'ring-transparent')}
                />
                <span className="text-sm font-semibold text-primary">{a.name}</span>
                {/* a phone's orbit is too narrow for the roles; the list under it has them */}
                <span className="-mt-1.5 hidden max-w-40 truncate text-xs text-tertiary sm:block">{a.role}</span>
              </a>
            )
          })}
        </div>
      </section>
      <aside
        aria-label={open && wide ? `${open.name}'s chat` : 'The team'}
        className={cx(
          'flex w-full min-w-0 flex-col border-t border-secondary lg:min-h-0 lg:shrink-0 lg:border-t-0 lg:border-l',
          open && wide ? 'min-h-0 flex-1 lg:w-1/2' : 'lg:w-110',
        )}
      >
        {open && wide ? (
          <>
            <div className="flex items-center gap-3 border-b border-secondary px-4 py-3 md:px-6">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <p className="min-w-0 truncate text-md font-semibold text-primary">
                  {open.name} <span className="font-normal text-tertiary">· {open.role}</span>
                </p>
                <button
                  type="button"
                  disabled={voice.status !== 'speaking' && (voice.status !== 'idle' || !voice.canPlay)}
                  onClick={() => frameRef.current?.contentWindow?.postMessage({ type: 'hgm-play' } satisfies ToTab, window.location.origin)}
                  className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-secondary"
                >
                  {speaking ? <PauseCircle aria-hidden="true" className="size-5" /> : <PlayCircle aria-hidden="true" className="size-5" />}
                  {speaking ? 'Pause' : 'Play'}
                </button>
              </div>
              {busy && (
                <span role="status" className="flex shrink-0 items-center gap-2 text-sm text-tertiary">
                  <span aria-hidden="true" className="size-2 rounded-full bg-claude motion-safe:animate-pulse" />
                  Thinking…
                </span>
              )}
              <button
                type="button"
                onClick={() => choose(open, true)}
                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
              >
                <Plus aria-hidden="true" className="size-4" />
                New chat
              </button>
            </div>
            <Job key={open.id} agent={open} className="border-b border-secondary px-4 py-2 md:px-6" />
            <iframe key={frame.n} ref={frameRef} name={ORBIT_FRAME} src={frame.src} title={`Chat with ${open.name}`} className="min-h-0 w-full flex-1 bg-primary" />
          </>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6">
            <h2 className="text-md font-semibold text-primary">The team</h2>
            <ul className="mt-3 flex flex-col gap-1">
              {AGENTS.map((a) => (
                <li key={a.id}>
                  <a
                    href={chatUrl(a, group, chats)}
                    onClick={onPick(a)}
                    className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 outline-focus-ring hover:bg-primary_hover focus-visible:outline-2"
                  >
                    <Mark agent={a} className="size-9 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold text-primary">{a.name}</span>
                        <span className="truncate text-xs text-tertiary">{a.role}</span>
                      </span>
                      <span className="mt-0.5 block text-sm text-secondary">{a.about}</span>
                    </span>
                  </a>
                  {/* beside the link, not in it: a fold inside a link would open the chat instead */}
                  <Job agent={a} className="pr-2 pb-2 pl-14" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  )
}
