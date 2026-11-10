'use client'

import { useEffect, useRef, useState, type DragEvent } from 'react'
import { File06, Upload01, XClose } from '@untitledui/icons'
import { Mark, SiteCell, type Agent } from '@/components/agent-orbit'
import { uploadOne } from '@/components/attachments'
import { Frame, quiet } from '@/components/dialogs'
import { AGENTS, DEVELOPERS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { dayOf, finished, oneLine, prOf, whatDone } from '@/lib/team-calendar.mjs'
import { ago } from '@/lib/use-library'

type Site = { name: string; domain: string; status: string; repos: string[] }
type Report = { id: string; at: string; agent: string; chat: string; asked: string; said: string }
type PR = { url: string; repo: string; number: number; title: string; createdAt: string; dev: string }
/** What the page has on the agent already: their list's lines (state and lateness). */
type Lines = { status?: string; late?: boolean }[]
/** One line of a card's details: a link, or a chat to open, with whose it is. */
type Row = { key: string; title: string; sub?: string; href?: string; agent?: string; chat?: string }
/**
 * A number on the page. A tap shows what is behind it (AnhTuan's Loom of 2026-11-09, 8:21 PM, tapping Websites: "to get
 * the information, click on this"): its `rows` in a dialog, or the part of the page with them (`jump`, an element id).
 */
type Card = { label: string; value: string | number; sub: string; tone?: 'brand' | 'warning'; rows?: () => Row[] | Promise<Row[]>; jump?: string }

const WEEK_MS = 7 * 24 * 3600_000
const RANK: Record<string, number> = { current: 0, onboarding: 1, '': 2 }
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
/** "13 current clients, 2 onboarding", from the registry's client statuses (registry/data/clients.json). */
const clients = (sites: Site[]) => {
  const n = (status: string) => sites.filter((s) => s.status === status).length
  return [n('current') && `${n('current')} current clients`, n('onboarding') && `${n('onboarding')} onboarding`].filter(Boolean).join(', ') || 'Their own repos'
}
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })
const byId = Object.fromEntries(AGENTS.map((a) => [a.id, a])) as Record<string, Agent>

/** A card's details: each line with its agent's face, a link out or its chat. */
function Details({ title, rows, onOpenChat, onClose }: { title: string; rows: Row[] | null; onOpenChat: (agent: string, chat: string) => void; onClose: () => void }) {
  return (
    <Frame title={title} onClose={onClose} className="max-w-160">
      {!rows && <p className="mt-3 text-sm text-tertiary">Loading…</p>}
      {rows && !rows.length && <p className="mt-3 text-sm text-tertiary">Nothing here right now.</p>}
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
                  Open chat
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex">
        <button type="button" onClick={onClose} className={quiet}>
          Close
        </button>
      </div>
    </Frame>
  )
}

/**
 * The top of an agent's own page on the AI page (AnhTuan's Loom "Agent features, calendar and designer overview",
 * 2026-11-09: "each one has their own overview ... be creative, like Lucas, how many websites he is managing"): who they
 * are, numbers about their work, and for a developer the websites they look after with each one's open PRs. Each number
 * and website opens what is behind it. Their work table, history and documents follow it (components/agent-orbit.tsx).
 * `waiting`: his Run, Send and Push live cards.
 */
export function AgentOverview({ agent, lines, prs, chats, waiting, onOpenChat }: { agent: Agent; lines: Lines | null; prs: PR[]; chats: { updatedAt: string }[]; waiting: number; onOpenChat: (agent: string, chat: string) => void }) {
  const [sites, setSites] = useState<Site[] | null>(null)
  const [reports, setReports] = useState<Report[]>([])
  const [shown, setShown] = useState<{ title: string; rows: Row[] | null } | null>(null)
  // one per agent (its key in agent-orbit.tsx), so nothing of the last agent's shows while these load
  useEffect(() => {
    fetch(`/api/agents/sites?agent=${agent.id}`)
      .then((r) => (r.ok ? r.json() : { sites: [] }))
      // current clients first, then onboarding ones, their own repos, and the rest
      .then((j) => setSites([...j.sites].sort((a: Site, b: Site) => (RANK[a.status] ?? 3) - (RANK[b.status] ?? 3))))
      .catch(() => setSites([]))
    fetch(`/api/agents/reports?since=${encodeURIComponent(new Date(Date.now() - WEEK_MS).toISOString())}`)
      .then((r) => (r.ok ? r.json() : { reports: [] }))
      .then((j) => setReports(j.reports))
      .catch(() => {})
  }, [agent.id])
  const team = agent.id === 'leo' ? ['leo', 'luke', 'mike'] : [agent.id]
  const theirPrs = prs.filter((p) => team.includes(p.dev))
  const jobs = reports.filter((r) => r.agent === agent.id && finished(r))
  const today = dayOf(new Date().toISOString())
  const todays = reports.filter((r) => dayOf(r.at) === today)
  const open = (lines ?? []).filter((l) => l.status !== 'done')
  const needs = open.filter((l) => l.status === 'needs').length
  const late = open.filter((l) => l.late).length
  const oldest = theirPrs.reduce((a, p) => (!a || p.createdAt < a ? p.createdAt : a), '')
  const prsOf = (s: Site) => theirPrs.filter((p) => s.repos.some((r) => same(r, p.repo)))
  const prRow = (p: PR): Row => ({ key: p.url, title: p.title, sub: `${p.repo.split('/').pop()} #${p.number} · opened ${ago(p.createdAt)}`, href: p.url, agent: p.dev })
  const reportRow = (r: Report): Row => ({ key: r.id, title: (finished(r) ? whatDone(r) : oneLine(r.said)) || r.asked, sub: when(r.at), href: prOf(r.said) || undefined, agent: r.agent, chat: r.chat || undefined })
  /** One website's details: the site, its repos and its open PRs. */
  const siteRows = (s: Site): Row[] => [
    ...(s.domain ? [{ key: 'site', title: s.domain, sub: s.status ? `Client ${s.status}` : 'The live site', href: `https://${s.domain}` }] : []),
    ...s.repos.map((r) => ({ key: r, title: r, sub: 'Code on GitHub', href: `https://github.com/${r}` })),
    ...prsOf(s).map(prRow),
  ]
  const list: Card = { label: 'On their list', value: lines ? open.length : '…', sub: needs ? `${needs} need you` : 'Nothing waiting on you', tone: needs ? 'warning' : undefined, jump: 'agent-work' }
  const done: Card = { label: 'Finished this week', value: jobs.length, sub: jobs[0] ? whatDone(jobs[0]) : 'No finished jobs yet', rows: () => jobs.map(reportRow) }
  const talks = (who: string): Card => ({ label: `Chats with ${who}`, value: chats.length, sub: chats[0] ? `Last ${ago(chats[0].updatedAt)}` : 'None yet', jump: 'agent-history' })
  // his cards waiting for a tap, from his to-do (app/api/todo), each with the chat it is in
  const cardsWaiting = () =>
    fetch('/api/todo')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((j: { items: { key: string; card?: boolean; agent: string; name: string; chat: string; at: string; text: string }[] }) =>
        j.items.filter((i) => i.card).map((i) => ({ key: i.key, title: i.text, sub: `${i.name} · ${ago(i.at)}`, agent: i.agent, chat: i.chat || undefined })),
      )
      .catch(() => [])
  const cards: Card[] =
    agent.id === 'sophia'
      ? [
          // her list is his late and due-today Asana tasks; the team reports to her, so she has no reports of her own
          { label: 'Your tasks late', value: lines ? late : '…', sub: late ? 'In Asana, past their date' : 'Nothing late', tone: late ? 'warning' : undefined, jump: 'agent-work' },
          { label: 'Due today', value: lines ? open.length - late : '…', sub: 'Your Asana tasks', jump: 'agent-work' },
          { label: 'Waiting for your tap', value: waiting, sub: 'Run, Send or Push live cards', tone: waiting ? 'brand' : undefined, rows: cardsWaiting },
          { label: 'Team reports today', value: todays.length, sub: todays[0] ? `Latest ${ago(todays[0].at)}` : 'None yet', rows: () => todays.map(reportRow) },
        ]
      : agent.id === 'emma'
        ? [
            { label: 'Still need someone', value: lines ? open.length : '…', sub: 'In the client and team spaces', jump: 'agent-work' },
            { label: 'For you to answer', value: lines ? late : '…', sub: late ? 'Messages waiting on you' : 'None waiting on you', tone: late ? 'warning' : undefined, jump: 'agent-work' },
            done,
            talks('her'),
          ]
        : DEVELOPERS.includes(agent.id)
          ? [
              {
                label: agent.id === 'leo' ? "His team's websites" : 'Websites',
                value: sites ? sites.length : '…',
                sub: sites ? clients(sites) : '',
                tone: 'brand',
                rows: () => (sites ?? []).map((s) => ({ key: s.name, title: s.name, sub: [s.domain, s.status && s.status !== 'current' && s.status, prsOf(s).length && `${prsOf(s).length} open PR${prsOf(s).length > 1 ? 's' : ''}`].filter(Boolean).join(' · '), href: s.domain ? `https://${s.domain}` : `https://github.com/${s.repos[0]}` })),
              },
              { label: 'Open PRs', value: theirPrs.length, sub: oldest ? `Oldest opened ${ago(oldest)}` : 'None open', rows: () => [...theirPrs].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(prRow) },
              list,
              done,
            ]
          : [list, done, talks('them')]
  const tap = async (c: Card) => {
    if (c.jump) return document.getElementById(c.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (!c.rows) return
    setShown({ title: `${agent.name}: ${c.label.toLowerCase()}`, rows: null })
    const rows = await c.rows()
    setShown((s) => s && { ...s, rows })
  }
  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-4">
        <Mark agent={agent} className="size-16 shrink-0" />
        <div className="min-w-0">
          <h1 className="text-display-xs font-semibold text-primary">{agent.name}</h1>
          <p className="text-sm text-tertiary">{agent.role}</p>
          <p className="mt-1 max-w-160 text-sm text-secondary">{agent.about}</p>
        </div>
      </header>
      <ul aria-label={`${agent.name} in numbers`} className="grid grid-cols-2 gap-3 @min-[52rem]:grid-cols-4">
        {cards.map((c) => (
          <li key={c.label} className="flex">
            <button
              type="button"
              onClick={() => void tap(c)}
              title={c.jump ? 'Show them on this page' : 'Show what this is'}
              className={cx(
                'flex w-full min-w-0 cursor-pointer flex-col rounded-xl px-4 py-3 text-left ring-1 ring-secondary outline-focus-ring ring-inset hover:ring-primary focus-visible:outline-2',
                c.tone === 'warning' && 'bg-utility-yellow-50 ring-utility-yellow-200',
                c.tone === 'brand' && 'bg-primary_hover',
              )}
            >
              <span className="text-sm text-tertiary">{c.label}</span>
              <span className="mt-1 text-display-xs font-semibold text-primary tabular-nums">{c.value}</span>
              <span className={cx('mt-1 line-clamp-2 text-xs', c.tone === 'warning' ? 'text-utility-yellow-700' : 'text-tertiary')}>{c.sub}</span>
            </button>
          </li>
        ))}
      </ul>
      {!!sites?.length && (
        <div>
          <h2 className="text-sm font-semibold text-primary">
            Websites <span className="font-normal text-tertiary">· {sites.length}</span>
          </h2>
          <ul className="mt-2 grid grid-cols-1 gap-2 @min-[36rem]:grid-cols-2 @min-[60rem]:grid-cols-3">
            {sites.map((s) => {
              const n = prsOf(s).length
              return (
                <li key={s.name} className="flex">
                  <button
                    type="button"
                    onClick={() => setShown({ title: s.name, rows: siteRows(s) })}
                    title="Show its site, code and open PRs"
                    className="flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left ring-1 ring-secondary outline-focus-ring ring-inset hover:bg-primary_hover focus-visible:outline-2"
                  >
                    <span className="min-w-0 flex-1">
                      <SiteCell site={s} />
                    </span>
                    {s.status && s.status !== 'current' && <span className="shrink-0 text-xs text-tertiary capitalize">{s.status}</span>}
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
        </div>
      )}
      {shown && <Details title={shown.title} rows={shown.rows} onOpenChat={onOpenChat} onClose={() => setShown(null)} />}
    </div>
  )
}

type Doc = { id: string; name: string; at: string }

/**
 * An agent's documents (lib/docs.mjs; the same Loom: "a file manager, so I can upload documents for them to follow"): he
 * drops or picks files, they go up as any upload does (app/api/upload) and onto this agent's list, and from their next
 * turn the agent is told each one's name and where to read it (lib/brain.mjs). × takes a file off their list; the file
 * stays in the uploads folder.
 */
export function AgentDocs({ agent }: { agent: Agent }) {
  const [docs, setDocs] = useState<Doc[] | null>(null)
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const pick = useRef<HTMLInputElement>(null)
  useEffect(() => {
    fetch(`/api/agents/docs?agent=${agent.id}`)
      .then((r) => (r.ok ? r.json() : { docs: [] }))
      .then((j) => setDocs(j.docs))
      .catch(() => setDocs([]))
  }, [agent.id])
  const change = (method: 'POST' | 'DELETE', body: object) =>
    fetch('/api/agents/docs', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agent: agent.id, ...body }) }).then(async (r) => {
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error ?? 'not saved')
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
    e.preventDefault()
    setOver(false)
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
      className={cx('rounded-xl', over && 'outline-2 outline-offset-4 outline-brand')}
    >
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-sm font-semibold text-primary">
          Documents <span className="font-normal text-tertiary">· {docs?.length ?? 0}</span>
        </h2>
        <button
          type="button"
          onClick={() => pick.current?.click()}
          className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
        >
          <Upload01 aria-hidden="true" className="size-3.5" />
          {busy ? 'Adding…' : 'Add file'}
        </button>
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
      </div>
      <p className="mt-1 text-xs text-tertiary">
        {agent.name} reads these before answering you. Drop files here or use Add file. Cover ID, card and account numbers first.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-error-primary">
          {error}
        </p>
      )}
      {docs && docs.length === 0 && !busy && (
        <p className="mt-2 rounded-xl px-4 py-6 text-center text-sm text-tertiary ring-1 ring-secondary ring-inset">No documents for {agent.name} yet.</p>
      )}
      {!!docs?.length && (
        <ul className="mt-2 divide-y divide-secondary rounded-xl ring-1 ring-secondary ring-inset">
          {docs.map((d) => (
            <li key={d.id} className="group flex items-center gap-3 px-3 py-2">
              <File06 aria-hidden="true" className="size-5 shrink-0 text-fg-quaternary" />
              <a
                href={`/api/upload?id=${encodeURIComponent(d.id)}`}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 flex-1 truncate rounded text-sm font-medium text-primary outline-focus-ring hover:underline focus-visible:outline-2"
              >
                {d.name}
              </a>
              <span className="shrink-0 text-xs text-tertiary">{ago(d.at)}</span>
              <button
                type="button"
                aria-label={`Take ${d.name} off ${agent.name}'s documents`}
                title="Take it off this list (the file stays)"
                onClick={() => change('DELETE', { id: d.id }).catch((err: Error) => setError(err.message))}
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-tertiary opacity-0 outline-focus-ring group-hover:opacity-100 hover:bg-white/8 hover:text-error-primary focus-visible:opacity-100 focus-visible:outline-2 [@media(hover:none)]:opacity-100"
              >
                <XClose aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
