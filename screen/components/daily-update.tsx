'use client'

import { useEffect, useState } from 'react'
import { RefreshCw01 } from '@untitledui/icons'
import { cardLook } from '@/components/agent-page'
import { ago } from '@/lib/use-library'

type Sent = { name: string; text: string; createTime: string }
type Daily = { for: string; dayName: string; text: string; at: string | null; sent: Sent | null; working: boolean; error: string }

/**
 * His daily update (lib/daily.mjs; AnhTuan's Loom, 2026-10-28: "what I have done, similar format like this ... and just
 * click the send button, that's it"), on Sophia's Daily update tab on the AI page, a card like her other tabs' (AnhTuan in
 * Olivia's chat, 2026-12-01: "this should be in Sophia tab now"; beside the Summary, sticky, before), and on the Summary
 * page below 1024 px, which has no agent screens. He can edit it; only his tap on Send posts it, to Client Websites, as
 * the box shows it.
 */
export function DailyUpdate() {
  const [daily, setDaily] = useState<Daily | null>(null)
  const [text, setText] = useState<string | null>(null) // his edits; null until he types
  const [fresh, setFresh] = useState(0) // his Refresh taps
  const [phase, setPhase] = useState<'ready' | 'sending'>('ready')
  const [error, setError] = useState('')

  useEffect(() => {
    let gone = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = (force: boolean) =>
      fetch(`/api/daily-update${force ? '?fresh=1' : ''}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`The update did not load (${r.status}).`))))
        .then((d: Daily) => {
          if (gone) return
          setDaily(d)
          if (d.working) timer = setTimeout(() => load(false), 4000) // Sophia is writing it: ask again
        })
        .catch((e: Error) => !gone && setError(e.message))
    load(fresh > 0)
    return () => {
      gone = true
      clearTimeout(timer)
    }
  }, [fresh])

  const shown = text ?? daily?.sent?.text ?? daily?.text ?? ''
  const send = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur()
    setPhase('sending')
    setError('')
    try {
      const r = await fetch('/api/daily-update', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: shown }) })
      const j = await r.json()
      if (r.ok) setDaily((d) => (d ? { ...d, sent: j.sent } : d))
      else setError(j.error ?? 'Not sent.')
    } catch {
      setError('Could not reach the server. Not sent.')
    }
    setPhase('ready')
  }

  const sentAt = daily?.sent && new Date(daily.sent.createTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return (
    <section aria-label="Daily update" className={cardLook}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-md font-semibold text-primary">Daily update</h2>
          <p className="text-xs text-tertiary">
            For {daily?.dayName ?? '…'} morning · to Client Websites
            {daily?.at && !daily.working && ` · by Sophia, ${ago(daily.at)}`}
          </p>
        </div>
        {!daily?.sent && (
          <button
            type="button"
            disabled={!daily || daily.working}
            onClick={() => {
              setText(null) // his Refresh: the new draft replaces his edits
              setFresh((n) => n + 1)
            }}
            className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-secondary outline-focus-ring hover:bg-primary_hover hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-40"
          >
            <RefreshCw01 aria-hidden="true" className="size-4" />
            Refresh
          </button>
        )}
      </div>
      {daily?.working && !daily.text ? (
        <p className="mt-3 text-sm text-tertiary">Sophia is writing it from this week&apos;s work and your tasks…</p>
      ) : (
        <textarea
          aria-label="Daily update text"
          value={shown}
          readOnly={Boolean(daily?.sent)}
          onChange={(e) => setText(e.target.value)}
          className="mt-3 field-sizing-content max-h-[60vh] min-h-40 w-full resize-none rounded-lg bg-primary p-3 font-mono text-xs leading-5 text-primary outline-focus-ring ring-1 ring-secondary ring-inset focus-visible:outline-2"
        />
      )}
      <div className="mt-3 flex items-center gap-3">
        {daily?.sent ? (
          <span className="text-sm font-medium text-success-primary">Sent to Client Websites {sentAt}</span>
        ) : (
          <button
            type="button"
            onClick={send}
            disabled={!shown.trim() || phase === 'sending' || daily?.working}
            className="rounded-lg bg-[#1a73e8] px-4 py-2 text-sm font-semibold text-white shadow-xs outline-focus-ring hover:bg-[#1765cc] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {phase === 'sending' ? 'Sending…' : 'Send'}
          </button>
        )}
        {daily?.working && daily.text && <span className="text-xs text-tertiary">Sophia is updating it…</span>}
      </div>
      {(error || daily?.error) && (
        <p role="alert" className="mt-2 text-sm text-error-primary">
          {error || daily?.error}
        </p>
      )}
    </section>
  )
}
