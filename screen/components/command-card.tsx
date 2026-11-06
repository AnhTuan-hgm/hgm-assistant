'use client'

import { useState } from 'react'
import { cx } from '@/lib/cx'

type Result = { ok: boolean; code?: number; said: string; tail?: string; at: string }
export type CommandProposal = { id: string; kind: 'command'; folder: string; command: string; why: string; refused?: string; ran?: string; result?: Result; cancelled?: string }

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

const button =
  'rounded-lg px-3.5 py-2 text-sm font-semibold outline-focus-ring transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

/**
 * One shell command an agent put up (lib/command.mjs; AnhTuan, 2026-11-03): the folder it runs in, the command and why.
 * His Agree runs it once on the server and the card keeps the tail of its output; Not agree tells the agent no
 * (app/api/card-cancel). A command the screen will not run says why, with no Agree.
 * `chat` in place of `session`: the card on My to-do (app/todo/page.tsx).
 */
export function CommandCard({ session, chat, proposal }: { session: string; chat?: string; proposal: CommandProposal }) {
  const [ran, setRan] = useState<string | null>(proposal.ran ?? null)
  const [result, setResult] = useState<Result | null>(proposal.result ?? null)
  const [phase, setPhase] = useState<'ready' | 'running' | 'cancelled'>(proposal.cancelled ? 'cancelled' : 'ready')
  const [error, setError] = useState('')
  const who = session ? { session } : { chat }

  // Not agree: the card is put away on the server too, and its agent is told it is a no (app/api/card-cancel)
  const cancel = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur()
    setPhase('cancelled')
    const failed = () => setError('Not agreed here, but the screen did not keep it. Try again.')
    fetch('/api/card-cancel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...who, proposal: proposal.id }) })
      .then((r) => !r.ok && failed())
      .catch(failed)
  }

  const agree = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur()
    setPhase('running')
    setError('')
    try {
      const r = await fetch('/api/run-command', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...who, proposal: proposal.id }) })
      const j = await r.json()
      if (j.ran) {
        setRan(j.ran)
        setResult(j.result)
      } else setError(j.error ?? 'Not run.')
    } catch {
      setError('Could not reach the server. It may still be running; reload to see.')
    }
    setPhase('ready')
  }

  return (
    <div className="mt-3 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset">
      <p className="text-xs font-semibold text-quaternary">Command</p>
      <pre className="mt-2 overflow-x-auto rounded-lg bg-tertiary px-3 py-2.5 font-mono text-sm break-words whitespace-pre-wrap text-primary">{proposal.command}</pre>
      <p className="mt-2 text-xs break-all text-tertiary">In {proposal.folder}</p>
      <p className="mt-1 text-sm text-secondary">{proposal.why}</p>
      {proposal.refused && !ran && <p className="mt-2 text-sm text-fg-warning-primary">{proposal.refused}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {ran ? (
          <span className={cx('text-sm font-medium', result?.ok ? 'text-success-primary' : 'text-error-primary')}>
            {result?.ok ? 'Ran' : 'Ran and failed'} {time(ran)}. {result ? result.said : 'What came back was not kept.'}
          </span>
        ) : phase === 'cancelled' ? (
          <span className="text-sm text-tertiary">Not agreed</span>
        ) : proposal.refused ? null : (
          <>
            <button
              type="button"
              onClick={agree}
              disabled={(!session && !chat) || phase === 'running'}
              className={cx(button, 'bg-brand-solid text-primary_on-brand shadow-xs hover:bg-brand-solid_hover')}
            >
              {phase === 'running' ? 'Running…' : 'Agree'}
            </button>
            <button type="button" onClick={cancel} disabled={phase === 'running'} className={cx(button, 'text-secondary hover:bg-primary_hover')}>
              Not agree
            </button>
          </>
        )}
      </div>
      {result?.tail && (
        <pre className="mt-3 max-h-60 overflow-auto rounded-lg bg-tertiary px-3 py-2.5 font-mono text-xs break-words whitespace-pre-wrap text-secondary">{result.tail}</pre>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-error-primary">
          {error}
        </p>
      )}
    </div>
  )
}
