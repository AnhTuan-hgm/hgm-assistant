'use client'

import { useEffect, useState } from 'react'
import { makerOf } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { askLines, minutesOver, minutesSince, usualRange } from '@/lib/proposal.mjs'

/** `usual`: how long its developer's jobs usually take, from their past ones (lib/estimate.mjs); none with too few. */
export type Usual = { low: number; high: number; n: number; sized: boolean }

/**
 * A running job's minutes since its Run (lib/proposal.mjs minutesSince), moving on the moment each whole minute since it
 * passes, so its bar in the chat and its Handed to line turn over together.
 */
export function useMinutes(since: string) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const at = Date.parse(since)
    if (Number.isNaN(at)) return
    const t = setTimeout(() => setNow(Date.now()), 60_000 - ((Date.now() - at) % 60_000) + 50)
    return () => clearTimeout(t)
  }, [since, now])
  return minutesSince(since, now)
}

// A fix job or work turn under way, as one bar in Untitled UI's style (AnhTuan's Loom, 2026-10-30: the job reports give
// him too much): it fills by the minutes since it started against how long such jobs usually take (lib/estimate.mjs, the
// top of the range, as the fix card's "usually done by"), held at 99% while it still runs, and "N min over" stands in for
// its percentage past that top. Its label is those minutes, counting up, the same number as its Handed to line
// (useMinutes; his Loom of Noah's chat, 2026-10-30: "About 70 min" was no real time). Too few past jobs for an estimate:
// the minutes over a bar that only breathes. Its bubble in the chat (app/page.tsx) and its agent's table on the AI page
// (components/agent-orbit.tsx) both draw it.
export function Progress({ run, className = 'w-72' }: { run: { since: string; usual?: Usual | null }; className?: string }) {
  const so = useMinutes(run.since)
  const about = run.usual?.high
  const over = minutesOver(so, run.usual)
  const pct = about ? Math.min(99, Math.round((so / about) * 100)) : 0
  const label = `${so} min`
  return (
    <div className={cx('max-w-full py-1', className)}>
      <div className="flex items-center gap-3">
        <div
          role="progressbar"
          aria-label={over ? `${label}, ${over} min over` : label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={about ? pct : undefined}
          className="h-2 flex-1 overflow-hidden rounded-md bg-quaternary"
        >
          <div
            className={cx('h-full rounded-md bg-fg-brand-primary transition-[width] duration-500 ease-linear', !about && 'w-full opacity-40 motion-safe:animate-pulse')}
            style={about ? { width: `${pct}%` } : undefined}
          />
        </div>
        {about ? (
          <span className={cx('shrink-0 text-sm font-medium tabular-nums', over ? 'text-warning-primary' : 'text-secondary')}>
            {over ? `${over} min over` : `${pct}%`}
          </span>
        ) : null}
      </div>
      <p className="mt-1.5 text-xs font-medium text-tertiary">{label}</p>
    </div>
  )
}
/** `by`: who makes it, the agent whose chat proposed it or its repo's developer (lib/agents.mjs makerFor). */
// `auto`: a simple one that started on its own, with no tap (lib/push.mjs runsOnItsOwn)
// `replaced`: a newer fix card for the same repo was saved in this chat after it (lib/proposal.mjs replaceCards); no Run
export type FixProposal = { id: string; kind: 'fix'; repo: string; ask: string; by?: string; size?: string; usual?: Usual; ran?: string; done?: string; cancelled?: string; replaced?: string; auto?: boolean }

const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

const button =
  'rounded-lg px-3.5 py-2 text-sm font-semibold outline-focus-ring transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

/**
 * A code change the brain proposes. Only a tap on Run starts it: `/fix <repo> <ask>` as a scoped job in the hub that
 * branches, changes, checks and opens a PR, never a merge. Its progress streams into the chat under this card. Never spoken.
 */
// onRefresh: ask the chat whether the change is still needed and still right (app/page.tsx), while it waits for Run.
// `chat` in place of `session`: the card on My to-do, where no page has its chat open (app/todo/page.tsx).
export function FixCard({ session, chat, proposal, onRefresh }: { session: string; chat?: string; proposal: FixProposal; onRefresh?: () => void }) {
  const [ran, setRan] = useState<string | null>(proposal.ran ?? null)
  const [waiting, setWaiting] = useState(false) // tapped mid-reply: it starts when that reply ends (app/api/fix-run)
  const [phase, setPhase] = useState<'ready' | 'starting' | 'cancelled'>(proposal.cancelled ? 'cancelled' : 'ready')
  const [error, setError] = useState('')

  // his Cancel stays: the card is put away on the server too, and its agent is told (app/api/card-cancel)
  const cancel = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur()
    setPhase('cancelled')
    const failed = () => setError('Cancelled here, but the screen did not keep it. Try again.')
    fetch('/api/card-cancel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...(session ? { session } : { chat }), proposal: proposal.id }) })
      .then((r) => !r.ok && failed())
      .catch(failed)
  }

  const run = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur() // holding Space to talk must not press it again
    setPhase('starting')
    setError('')
    try {
      const r = await fetch('/api/fix-run', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(session ? { session, proposal: proposal.id } : { chat, proposal: proposal.id }),
      })
      const j = await r.json()
      if (r.ok || j.ran) {
        setRan(j.ran)
        setWaiting(Boolean(j.waiting))
      } else setError(j.error ?? 'Not started.')
    } catch {
      setError('Could not reach the server. Not started.')
    }
    setPhase('ready')
  }

  const dev = makerOf(proposal)
  const { size, usual, done } = proposal
  const { first, rest } = askLines(proposal.ask)
  const replaced = Boolean(proposal.replaced) && !ran // a newer card for this repo replaced it; no Run, no Refresh
  // "Medium · Leo usually 8 to 15 min, 6 jobs"; no line without a size or a range, and never a guessed one
  const sizing = [
    size && size[0].toUpperCase() + size.slice(1),
    usual && `${dev} usually ${usualRange(usual)}, ${usual.n} jobs${usual.sized ? '' : ' of any size'}`,
  ].filter(Boolean)
  // once it ran: when it is usually done by (the top of the range), or how long it took
  const when = !ran
    ? ''
    : done
      ? ` Took ${Math.max(1, Math.round((Date.parse(done) - Date.parse(ran)) / 60_000))} min.`
      : usual
        ? ` Usually done by ${time(Date.parse(ran) + usual.high * 60_000)}.`
        : ''

  return (
    <div className="mt-3 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset">
      <p className="flex items-center gap-2 text-xs font-semibold text-quaternary">
        Code change · {dev}
        {proposal.auto && (
          <span title="Simple, so it started on its own; Push live is still your tap" className="rounded-full bg-utility-brand-50 px-1.5 py-px text-[11px] font-semibold text-utility-brand-700 ring-1 ring-utility-brand-200 ring-inset">
            Auto
          </span>
        )}
      </p>
      <p className="mt-1 text-sm font-semibold text-primary">{proposal.repo}</p>
      {sizing.length > 0 && <p className="mt-0.5 text-xs text-tertiary">{sizing.join(' · ')}</p>}
      {/* the ask as its first sentence, then up to five more as bullets; the full ask under Details (the /fix ask is unchanged) */}
      <p className="mt-2 text-md font-semibold text-primary">{first}</p>
      {rest.length > 0 && (
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-md text-secondary">
          {rest.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
      <details className="mt-2 text-sm text-tertiary">
        <summary className="cursor-pointer font-medium text-secondary">Details</summary>
        <p className="mt-2 text-sm whitespace-pre-wrap text-secondary">{proposal.ask}</p>
      </details>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {ran ? (
          <span className="text-sm font-medium text-success-primary">
            {waiting ? 'Starts when this reply ends.' : `Started ${proposal.auto ? 'on its own ' : ''}${time(Date.parse(ran))}.${when}`} It branches, checks and opens a PR; it never merges.
          </span>
        ) : replaced ? (
          <span className="text-sm text-tertiary">Replaced by the newer card below</span>
        ) : phase === 'cancelled' ? (
          <span className="text-sm text-tertiary">Not run</span>
        ) : (
          <>
            <button
              type="button"
              onClick={run}
              disabled={(!session && !chat) || phase === 'starting'}
              className={cx(button, 'bg-brand-solid text-primary_on-brand shadow-xs hover:bg-brand-solid_hover')}
            >
              {phase === 'starting' ? 'Starting…' : 'Run'}
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={phase === 'starting'}
              className={cx(button, 'text-secondary hover:bg-primary_hover')}
            >
              Cancel
            </button>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={phase === 'starting'}
                title="Ask whether this change is still needed and still right"
                className={cx(button, 'text-secondary hover:bg-primary_hover')}
              >
                Refresh
              </button>
            )}
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-error-primary">
          {error}
        </p>
      )}
    </div>
  )
}
