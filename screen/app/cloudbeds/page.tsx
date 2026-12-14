'use client'

import { useT, agoText, readLang } from '@/lib/i18n'
import { useEffect, useState, type ReactNode } from 'react'
import { Building07, Check, CheckCircle } from '@untitledui/icons'
import { Mark } from '@/components/agent-orbit'
import { groupLabel, isAgents } from '@/components/group-icon'
import { Line, type Item } from '@/components/todo-column'
import { AGENTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { useLibrary } from '@/lib/use-library'

type Step = { text: string; done: boolean; prs: number[] }
type Milestone = { title: string; done: number; total: number; items: Step[] }
type Progress = { milestones: Milestone[]; done: number; total: number; booking: Milestone | null; missing?: boolean; error?: string }
type PR = { number: number; title: string; url: string; state: string; createdAt: string; mergedAt: string; summary: string; tested: boolean }
type ChannelLine = { id: string; at: string; agent: string; text: string; link: string; chat: string }
type Data = { repo: string; at: string; waiting: Item[]; progress: Progress; prs: { items: PR[]; error?: string }; activity: ChannelLine[] }

// The server keeps GitHub's answer a minute (lib/cloudbeds.mjs); the page asks again every 5.
const ago = (iso: string) => agoText(iso, readLang())
const READ_MS = 5 * 60_000
// "#3" in a PROGRESS.md line is that PR of the repo, as lib/cloudbeds.mjs reads it; one group, so split keeps it
const REF = /((?<![\w&/])#\d+\b)/
const link = 'font-semibold text-brand-secondary underline underline-offset-2 outline-focus-ring hover:text-brand-secondary_hover focus-visible:outline-2'
const pill = 'shrink-0 rounded-full px-1.5 py-px text-[11px] font-semibold whitespace-nowrap ring-1 ring-inset'
const STATE: Record<string, [string, string]> = {
  OPEN: ['Open', 'bg-utility-blue-50 text-utility-blue-700 ring-utility-blue-200'],
  MERGED: ['Merged', 'bg-utility-purple-50 text-utility-purple-700 ring-utility-purple-200'],
  CLOSED: ['Closed', 'bg-secondary text-tertiary ring-secondary'],
}

/** A PROGRESS.md line with each "#n" a link to that PR. */
function Linked({ text, repo }: { text: string; repo: string }) {
  return text.split(REF).map((part, i) =>
    i % 2 ? (
      <a key={i} href={`${repo}/pull/${part.slice(1)}`} target="_blank" rel="noreferrer" className={link}>
        {part}
      </a>
    ) : (
      part
    ),
  )
}

/** How far `done` of `total` is, in Untitled UI's progress style: the brand fill, green once all are done. */
function Bar({ done, total, label }: { done: number; total: number; label: string }) {
  const { t: ui } = useT()
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={ui(`${done} of ${total} done`, `${done}/${total} hoàn thành`)}
      className="h-2 min-w-16 flex-1 overflow-hidden rounded-md bg-quaternary"
    >
      <div className={cx('h-full rounded-md', pct === 100 ? 'bg-fg-success-primary' : 'bg-fg-brand-primary')} style={{ width: `${pct}%` }} />
    </div>
  )
}

function Section({ id, title, count, children }: { id?: string; title: string; count?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 rounded-xl bg-primary p-4 ring-1 ring-secondary ring-inset md:p-5">
      <h2 className="text-md font-semibold text-primary">
        {title} {count !== undefined && <span className="font-normal text-tertiary tabular-nums">· {count}</span>}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

const Note = ({ children, bad }: { children: ReactNode; bad?: boolean }) => (
  <p role={bad ? 'alert' : undefined} className={cx('text-sm', bad ? 'text-error-primary' : 'text-tertiary')}>
    {children}
  </p>
)

/** What Progress or Booking flow says when PROGRESS.md cannot give it: no file on main, or GitHub's error. */
function NoProgress({ progress, repo, what }: { progress: Progress; repo: string; what: string }) {
  const { t: ui } = useT()
  if (progress.error) return <Note bad>GitHub: {progress.error}</Note>
  return (
    <Note>
      {ui("No PROGRESS.md on main in")}{' '}
      <a href={repo} target="_blank" rel="noreferrer" className={link}>
        {repo.replace('https://github.com/', '')}
      </a>{' '}
      {ui("yet, so no")} {what}.
    </Note>
  )
}

/** Who a line is from: their face, or AnhTuan's initial for what he sent or pushed himself. */
function Face({ agent }: { agent: string }) {
  const a = AGENTS.find((x) => x.id === agent)
  if (a) return <Mark agent={a} className="mt-0.5 size-8 shrink-0" />
  return (
    <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary">
      A
    </span>
  )
}

const chatHref = (chat: string) => `/?chat=${encodeURIComponent(chat)}`

/**
 * The Cloudbeds Template tab (AnhTuan in Olivia's chat, 2026-11-18: "add 1 tab call: Cloudbed Template ... Need a todo
 * list, progress, what done and what not. Booking flow"), from lib/cloudbeds.mjs: what waits on him for the template, the
 * build's PROGRESS.md on main as milestones, its Booking flow milestone as steps, the repo's PRs and the Team channel's
 * lines about it. Read when the tab opens and every 5 minutes.
 */
export default function CloudbedsPage() {
  const { t: ui } = useT()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const read = () =>
      fetch('/api/cloudbeds')
        .then(async (r) => {
          const j = await r.json()
          if (!r.ok) throw new Error(j.error ?? `The server answered ${r.status}.`)
          setData(j)
          setError('')
        })
        .catch((e: Error) => setError(e.message || 'Could not reach the server.'))
    read()
    const t = setInterval(read, READ_MS)
    return () => clearInterval(t)
  }, [])

  // A line's chat; Emma's lines have none and ask her in her newest chat, else a new one in the AI group (app/todo's href)
  const { groups, chats } = useLibrary()
  const ai = groups.find((g) => isAgents(groupLabel(g.name)))
  const href = (i: Item) => {
    if (i.chat || !i.ask) return i.chat ? chatHref(i.chat) : ai ? `/groups/${ai.id}` : '/'
    const at = chats.find((c) => c.agent === i.agent)?.id
    return `${at ? `/?chat=${at}&` : `/?${ai ? `group=${ai.id}&` : ''}agent=${i.agent}&`}ask=${encodeURIComponent(i.ask)}`
  }

  const repo = data?.repo ?? ''
  const progress = data?.progress
  const shown = progress?.milestones.length ? progress : null
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
      <header className="max-w-3xl px-6 pt-8 pb-4 md:px-10">
        <div className="flex items-center gap-3">
          <Building07 aria-hidden="true" className="size-6 text-fg-quaternary" />
          <h1 className="text-display-xs font-semibold text-primary">{ui("Cloudbeds Template")}</h1>
        </div>
        {repo && (
          <a href={repo} target="_blank" rel="noreferrer" className={cx(link, 'mt-2 inline-block text-sm')}>
            {repo.replace('https://github.com/', '')}
          </a>
        )}
        <p className="mt-1 text-sm text-secondary">{ui("Test mode only: Stripe test keys, a Cloudbeds sandbox or mock, never the live property.")}</p>
        {data && <p className="mt-1 text-xs text-tertiary">{ui("Read from GitHub")} {ago(data.at)}.</p>}
      </header>

      <div className="flex max-w-3xl flex-col gap-4 px-3 pb-10 md:px-7">
        {error && <Note bad>{error}</Note>}
        {!data && !error && <Note>{ui("Reading GitHub…")}</Note>}
        {data && progress && (
          <>
            <Section title={ui("Waiting on you")} count={data.waiting.length}>
              {data.waiting.length === 0 && <Note>{ui("Nothing for the template waits on you.")}</Note>}
              <ul className="-mx-2 flex flex-col gap-0.5">
                {data.waiting.map((i) => (
                  <li key={i.key} className="flex items-start gap-3 rounded-lg px-2 py-2">
                    <Face agent={i.agent} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold text-primary">{i.name}</span>
                        {i.at && <span className="text-xs text-tertiary">{ago(i.at)}</span>}
                      </p>
                      <Line i={i} />
                    </div>
                    {/* a chat link opens that chat's tab (components/frame-bridge.tsx); Emma's lines with no chat ask her, as on My to-do */}
                    <a
                      href={href(i)}
                      className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
                    >
                      {i.chat ? ui("Open chat") : `Ask ${i.name}`}
                    </a>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title={ui("Progress")} count={shown ? ui(`${progress.done} of ${progress.total} done`, `${progress.done}/${progress.total} hoàn thành`) : undefined}>
              {!shown && (progress.missing || progress.error) && <NoProgress progress={progress} repo={repo} what={ui("milestones")} />}
              {!shown && !progress.missing && !progress.error && <Note>{ui("PROGRESS.md on main has no “## ” milestones yet.")}</Note>}
              {shown && (
                <>
                  <Bar done={progress.done} total={progress.total} label={ui("The whole build", "Toàn bộ bản dựng")} />
                  <ol className="mt-4 flex flex-col gap-4">
                    {progress.milestones.map((m, n) => {
                      const booking = m.title === progress.booking?.title
                      return (
                        <li key={n} className="border-t border-secondary pt-4">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                            <h3 className="min-w-0 flex-1 basis-48 text-sm font-semibold text-primary">{m.title}</h3>
                            <span className="text-xs text-tertiary tabular-nums">
                              {m.done} {ui("of")} {m.total}
                            </span>
                            <div className="flex w-full sm:w-40">
                              <Bar done={m.done} total={m.total} label={m.title} />
                            </div>
                          </div>
                          {booking ? (
                            <p className="mt-2 text-sm text-tertiary">
                              {ui("Its steps are in")}{' '}
                              {/* a button, not #booking-flow: in a tab, frame-bridge takes a same-page link to the tab row */}
                              <button
                                type="button"
                                onClick={() => document.getElementById('booking-flow')?.scrollIntoView({ behavior: 'smooth' })}
                                className={cx(link, 'cursor-pointer')}
                              >
                                {ui("Booking flow")}
                              </button>{' '}
                              {ui("below.")}
                            </p>
                          ) : (
                            <ul className="mt-2 flex flex-col gap-1">
                              {m.items.map((s, k) => (
                                <li key={k} className="flex items-start gap-2 text-sm">
                                  {s.done ? (
                                    <CheckCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-success-primary" />
                                  ) : (
                                    <span aria-hidden="true" className="mt-0.5 size-4 shrink-0 rounded-full ring-1 ring-primary ring-inset" />
                                  )}
                                  <span className={s.done ? 'text-tertiary' : 'text-secondary'}>
                                    <span className="sr-only">{s.done ? ui('Done: ', 'Đã xong: ') : ui('Not done: ', 'Chưa xong: ')}</span>
                                    <Linked text={s.text} repo={repo} />
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                </>
              )}
            </Section>

            <Section id="booking-flow" title={ui("Booking flow")} count={progress.booking ? `${progress.booking.done} of ${progress.booking.total} done` : undefined}>
              {!shown && (progress.missing || progress.error) ? (
                <NoProgress progress={progress} repo={repo} what="Booking flow steps" />
              ) : !progress.booking ? (
                <Note>{ui("No milestone in PROGRESS.md starts with “Booking flow” yet.")}</Note>
              ) : (
                <ol className="flex flex-col">
                  {progress.booking.items.map((s, k, all) => (
                    <li key={k} className="relative flex gap-3 pb-4 last:pb-0">
                      {/* the line down to the next step */}
                      {k < all.length - 1 && <span aria-hidden="true" className="absolute top-8 bottom-1 left-[15px] w-0.5 rounded-full bg-quaternary" />}
                      <span
                        aria-hidden="true"
                        className={cx(
                          'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums',
                          s.done ? 'bg-success-primary text-fg-success-primary' : 'bg-primary text-secondary ring-1 ring-primary ring-inset',
                        )}
                      >
                        {s.done ? <Check className="size-4" /> : k + 1}
                      </span>
                      <p className={cx('min-w-0 pt-1.5 text-sm', s.done ? 'text-tertiary' : 'font-medium text-primary')}>
                        <span className="sr-only">
                          {ui("Step")} {k + 1}, {s.done ? ui("done") : ui('not done', 'chưa xong')}:{' '}
                        </span>
                        <Linked text={s.text} repo={repo} />
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </Section>

            <Section title={ui("Pull requests")} count={data.prs.items.length}>
              {data.prs.error && <Note bad>GitHub: {data.prs.error}</Note>}
              {!data.prs.error && data.prs.items.length === 0 && <Note>{ui("No PRs in the repo yet.")}</Note>}
              <ul className="flex flex-col gap-2">
                {data.prs.items.map((p) => {
                  const [label, look] = STATE[p.state] ?? [p.state, STATE.CLOSED[1]]
                  return (
                    <li key={p.url} className="rounded-lg p-3 ring-1 ring-secondary ring-inset">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cx(pill, look)}>{ui(label, ({Open:'Đang mở',Merged:'Đã hợp nhất',Closed:'Đã đóng'} as Record<string,string>)[label])}</span>
                        {p.tested && (
                          <span className={cx(pill, 'flex items-center gap-1 bg-utility-green-50 text-utility-green-700 ring-utility-green-200')}>
                            <Check aria-hidden="true" className="size-3" />
                            {ui("Tested in test mode")}
                          </span>
                        )}
                        <span className="text-xs text-tertiary">{p.mergedAt ? `${ui('merged', 'đã hợp nhất')} ${ago(p.mergedAt)}` : `${ui('opened', 'đã mở')} ${ago(p.createdAt)}`}</span>
                      </div>
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1.5 block text-sm font-semibold break-words text-primary underline-offset-2 outline-focus-ring hover:underline focus-visible:outline-2"
                      >
                        #{p.number} {p.title}
                      </a>
                      {p.summary && <p className="mt-0.5 line-clamp-2 text-sm text-tertiary">{p.summary}</p>}
                    </li>
                  )
                })}
              </ul>
            </Section>

            <Section title={ui("Team activity")} count={data.activity.length}>
              {data.activity.length === 0 && <Note>{ui("Nothing on the Team channel names Cloudbeds or Glasscombe in the last 14 days.")}</Note>}
              <ul className="-mx-2 flex flex-col gap-0.5">
                {data.activity.map((l) => (
                  <li key={l.id} className="flex items-start gap-3 rounded-lg px-2 py-2">
                    <Face agent={l.agent} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold text-primary">{AGENTS.find((a) => a.id === l.agent)?.name ?? 'AnhTuan'}</span>
                        <span className="text-xs text-tertiary">{ago(l.at)}</span>
                      </p>
                      <p className="text-sm break-words text-secondary">{l.text}</p>
                      {(l.link || l.chat) && (
                        <p className="mt-1 flex flex-wrap gap-3 text-xs">
                          {l.link && (
                            <a href={l.link} target="_blank" rel="noreferrer" className={cx(link, 'min-w-0 max-w-full truncate')}>
                              {l.link.replace(/^https:\/\/(github\.com\/)?/, '')}
                            </a>
                          )}
                          {l.chat && (
                            <a href={chatHref(l.chat)} className={link}>
                              {ui("Open chat")}
                            </a>
                          )}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          </>
        )}
      </div>
    </main>
  )
}
