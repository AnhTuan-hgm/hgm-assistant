'use client'

import { useState } from 'react'
import { cx } from '@/lib/cx'
import { localeOf, readLang, useT } from '@/lib/i18n'
import { stepTitle } from '@/lib/proposal.mjs'

type Result = { ok: boolean; said: string; at: string }
export type StepProposal = { id: string; kind: 'step'; step: string; target: string; key?: string; value: string; refused?: string; ran?: string; result?: Result; cancelled?: string }

const time = (iso: string, lang = 'en') => new Date(iso).toLocaleTimeString(localeOf(lang), { hour: 'numeric', minute: '2-digit' })

const button =
  'rounded-lg px-3.5 py-2 text-sm font-semibold outline-focus-ring transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

/**
 * One live step an agent cannot take itself (lib/steps.mjs; AnhTuan's Loom, 2026-10-30): a Netlify deploy or env value, a
 * new hgmwebteam repo, or one SQL statement. Only his tap on Run carries it out, once, on the server, and the card then
 * shows what came back. One that names a booking or money flow, or deletes or drops, says why and has no Run.
 * `chat` in place of `session`: the card on My to-do (app/todo/page.tsx).
 */
export function StepCard({ session, chat, proposal }: { session: string; chat?: string; proposal: StepProposal }) {
  const { lang, t } = useT()
  const [ran, setRan] = useState<string | null>(proposal.ran ?? null)
  const [result, setResult] = useState<Result | null>(proposal.result ?? null)
  const [phase, setPhase] = useState<'ready' | 'running' | 'cancelled'>(proposal.cancelled ? 'cancelled' : 'ready')
  const [error, setError] = useState('')
  const who = session ? { session } : { chat }

  // his Cancel stays: the card is put away on the server too, and its agent is told (app/api/card-cancel)
  const cancel = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur()
    setPhase('cancelled')
    const failed = () =>
      setError(readLang() === 'vi' ? 'Đã hủy ở đây nhưng máy chủ chưa lưu được. Vui lòng thử lại.' : 'Cancelled here, but the screen did not keep it. Try again.')
    fetch('/api/card-cancel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...who, proposal: proposal.id }) })
      .then((r) => !r.ok && failed())
      .catch(failed)
  }

  const run = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur() // holding Space to talk must not press it again
    setPhase('running')
    setError('')
    const vi = readLang() === 'vi'
    try {
      const r = await fetch('/api/run-step', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...who, proposal: proposal.id }) })
      const j = await r.json()
      if (j.ran) {
        setRan(j.ran)
        setResult(j.result)
      } else setError(j.error ?? (vi ? 'Chưa chạy.' : 'Not run.'))
    } catch {
      setError(vi ? 'Không kết nối được máy chủ. Có thể lệnh vẫn đang chạy; tải lại để xem.' : 'Could not reach the server. It may still be running; reload to see.')
    }
    setPhase('ready')
  }

  return (
    <div className="mt-3 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset">
      <p className="text-xs font-semibold text-quaternary">{t('Live step', 'Bước thực thi')}</p>
      <p className="mt-1 text-sm font-semibold break-all text-primary">{stepTitle(proposal)}</p>
      {proposal.value && (
        <pre className="mt-2 max-h-60 overflow-auto rounded-lg bg-tertiary px-3 py-2.5 font-mono text-sm break-words whitespace-pre-wrap text-secondary">{proposal.value}</pre>
      )}
      {proposal.refused && !ran && <p className="mt-2 text-sm text-fg-warning-primary">{proposal.refused}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {ran ? (
          <span className={cx('text-sm font-medium', result?.ok ? 'text-success-primary' : 'text-error-primary')}>
            {result?.ok ? t('Ran', 'Đã chạy') : t('Tapped Run', 'Đã bấm Chạy')} {time(ran, lang)}.{' '}
            {result ? result.said : t('What came back was not kept.', 'Kết quả trả về không được lưu lại.')}
          </span>
        ) : phase === 'cancelled' ? (
          <span className="text-sm text-tertiary">{t('Not run', 'Chưa chạy')}</span>
        ) : proposal.refused ? null : (
          <>
            <button
              type="button"
              onClick={run}
              disabled={(!session && !chat) || phase === 'running'}
              className={cx(button, 'bg-brand-solid text-primary_on-brand shadow-xs hover:bg-brand-solid_hover')}
            >
              {phase === 'running' ? t('Running…', 'Đang chạy…') : t('Run', 'Chạy')}
            </button>
            <button type="button" onClick={cancel} disabled={phase === 'running'} className={cx(button, 'text-secondary hover:bg-primary_hover')}>
              {t('Cancel', 'Hủy')}
            </button>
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
