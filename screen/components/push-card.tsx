'use client'

import { useEffect, useState } from 'react'
import { cx } from '@/lib/cx'

export type PushProposal = { id: string; kind: 'push'; pr: string; title: string; pushed?: Pushed; cancelled?: string }
type Pushed = { mergedAt: string; said: string }
type Info = { title: string; state: string; mergedAt: string | null; draft: boolean; money: string[]; pushed: Pushed | null }

const button =
  'rounded-lg px-3.5 py-2 text-sm font-semibold outline-focus-ring transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

/**
 * A pull request to push live (lib/push.mjs; AnhTuan's Looms, 2026-10-28). The card checks it on GitHub first: its state,
 * and whether it touches a booking or money flow, which goes to Leshan and gets no button. Only his tap merges it.
 * `chat` in place of `session`: the card on My to-do (app/todo/page.tsx).
 */
export function PushCard({ session, chat, proposal }: { session: string; chat?: string; proposal: PushProposal }) {
  const [info, setInfo] = useState<Info | null>(null)
  const [pushed, setPushed] = useState<Pushed | null>(proposal.pushed ?? null)
  const [phase, setPhase] = useState<'ready' | 'pushing' | 'cancelled'>(proposal.cancelled ? 'cancelled' : 'ready')
  const [error, setError] = useState('')
  const who = session ? { session } : { chat }

  useEffect(() => {
    if (!session && !chat) return
    let gone = false
    const q = session ? `session=${encodeURIComponent(session)}` : `chat=${encodeURIComponent(chat ?? '')}`
    fetch(`/api/push-live?${q}&proposal=${encodeURIComponent(proposal.id)}`)
      .then(async (r) => {
        const j = await r.json()
        if (gone) return
        if (!r.ok) return setError(j.error ?? 'Could not check the PR on GitHub.')
        setInfo(j)
        if (j.pushed) setPushed(j.pushed)
      })
      .catch(() => !gone && setError('Could not reach the server.'))
    return () => {
      gone = true
    }
  }, [session, chat, proposal.id])

  // his Cancel stays: the card is put away on the server too, and its agent is told (app/api/card-cancel)
  const cancel = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur()
    setPhase('cancelled')
    const failed = () => setError('Cancelled here, but the screen did not keep it. Try again.')
    fetch('/api/card-cancel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...who, proposal: proposal.id }) })
      .then((r) => !r.ok && failed())
      .catch(failed)
  }

  const push = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur() // holding Space to talk must not press it again
    setPhase('pushing')
    setError('')
    try {
      const r = await fetch('/api/push-live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...who, proposal: proposal.id }) })
      const j = await r.json()
      if (r.ok) setPushed(j.pushed)
      else setError(j.error ?? 'Not pushed.')
    } catch {
      setError('Could not reach the server. Not pushed.')
    }
    setPhase('ready')
  }

  const merged = pushed ?? (info?.state === 'MERGED' ? { mergedAt: info.mergedAt ?? '', said: 'It was merged already.' } : null)
  const at = merged?.mergedAt && new Date(merged.mergedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const blocked = Boolean(info?.money.length)
  return (
    <div className="mt-3 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset">
      <p className="text-xs font-semibold text-quaternary">Push live</p>
      <a href={proposal.pr} target="_blank" rel="noreferrer" className="mt-1 block text-sm font-semibold break-all text-primary underline-offset-2 hover:underline">
        {info?.title || proposal.title || proposal.pr}
      </a>
      <p className="mt-0.5 text-xs break-all text-tertiary">{proposal.pr.replace('https://github.com/', '')}</p>
      {blocked && !merged && (
        <p className="mt-2 text-sm text-fg-warning-primary">
          This touches a booking or money flow ({info!.money.join(', ')}), so it goes to Leshan, not live from here.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {merged ? (
          <span className="text-sm font-medium text-success-primary">
            Merged{at ? ` ${at}` : ''}. {pushed?.said ?? ''}
          </span>
        ) : phase === 'cancelled' ? (
          <span className="text-sm text-tertiary">Not pushed</span>
        ) : info && info.state !== 'OPEN' ? (
          <span className="text-sm text-tertiary">This PR is {info.state.toLowerCase()}.</span>
        ) : blocked ? null : (
          <>
            <button
              type="button"
              onClick={push}
              disabled={!info || info.draft || phase === 'pushing'}
              className={cx(button, 'bg-brand-solid text-primary_on-brand shadow-xs hover:bg-brand-solid_hover')}
            >
              {phase === 'pushing' ? 'Pushing…' : !info ? 'Checking…' : 'Push live'}
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={phase === 'pushing'}
              className={cx(button, 'text-secondary hover:bg-primary_hover')}
            >
              Cancel
            </button>
            {info?.draft && <span className="text-sm text-tertiary">Still a draft on GitHub.</span>}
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
