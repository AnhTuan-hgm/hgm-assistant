'use client'

import { useEffect, useState } from 'react'
import { chip } from '@/components/fix-card'
import { type Shot, Thumb } from '@/components/review-list'
import { cx } from '@/lib/cx'
import { localeOf, readLang, useT } from '@/lib/i18n'

// `preapproved`: made by a job he pre-approved (components/fix-card.tsx Run & push live), so the server pushes it itself;
// `notPushed`: why it did not, and it waits for his tap like any other (lib/brain.mjs pushWhenDone)
export type PushProposal = { id: string; kind: 'push'; pr: string; title: string; pushed?: Pushed; cancelled?: string; preapproved?: string; notPushed?: string }
type Pushed = { mergedAt: string; said: string }
type Info = { title: string; state: string; mergedAt: string | null; draft: boolean; money: string[]; shots: Shot[]; pushed: Pushed | null; preapproved: string | null; notPushed: string | null; pushing: boolean }

const button =
  'rounded-lg px-3.5 py-2 text-sm font-semibold outline-focus-ring transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

/**
 * A pull request to push live (lib/push.mjs; AnhTuan's Looms, 2026-10-28). The card checks it on GitHub first: its state,
 * and whether it touches a booking or money flow, which goes to Leshan and gets no button. Only his tap merges it, made
 * here or in advance on its code change card (Run & push live, Push live when done; AnhTuan's Loom, 2026-11-26): then the
 * server pushes it as the job ends, and the card says Pre-approved and is read again every 5 s until that is done.
 * `chat` in place of `session`: the card on My to-do (app/todo/page.tsx).
 */
export function PushCard({ session, chat, proposal }: { session: string; chat?: string; proposal: PushProposal }) {
  const { t: ui } = useT()
  const { lang, t } = useT()
  const [info, setInfo] = useState<Info | null>(null)
  const [pushed, setPushed] = useState<Pushed | null>(proposal.pushed ?? null)
  const [phase, setPhase] = useState<'ready' | 'pushing' | 'cancelled'>(proposal.cancelled ? 'cancelled' : 'ready')
  const [error, setError] = useState('')
  const [reads, setReads] = useState(0) // each one reads the PR and the card again
  const who = session ? { session } : { chat }

  useEffect(() => {
    if (!session && !chat) return
    let gone = false
    const vi = readLang() === 'vi'
    const q = session ? `session=${encodeURIComponent(session)}` : `chat=${encodeURIComponent(chat ?? '')}`
    fetch(`/api/push-live?${q}&proposal=${encodeURIComponent(proposal.id)}`)
      .then(async (r) => {
        const j = await r.json()
        if (gone) return
        if (!r.ok) return setError(j.error ?? (vi ? 'Không kiểm tra được PR trên GitHub.' : 'Could not check the PR on GitHub.'))
        setError('')
        setInfo(j)
        if (j.pushed) setPushed(j.pushed)
      })
      .catch(() => !gone && setError(vi ? 'Không kết nối được máy chủ.' : 'Could not reach the server.'))
    return () => {
      gone = true
    }
  }, [session, chat, proposal.id, reads])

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

  const push = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur() // holding Space to talk must not press it again
    setPhase('pushing')
    setError('')
    const vi = readLang() === 'vi'
    try {
      const r = await fetch('/api/push-live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...who, proposal: proposal.id }) })
      const j = await r.json()
      if (r.ok) setPushed(j.pushed)
      else setError(j.error ?? (vi ? 'Chưa push live được.' : 'Not pushed.'))
    } catch {
      setError(vi ? 'Không kết nối được máy chủ. Chưa push live.' : 'Could not reach the server. Not pushed.')
    }
    setPhase('ready')
  }

  const merged = pushed ?? (info?.state === 'MERGED' ? { mergedAt: info.mergedAt ?? '', said: t('It was merged already.', 'PR này đã được merge trước đó.') } : null)
  const at = merged?.mergedAt && new Date(merged.mergedAt).toLocaleTimeString(localeOf(lang), { hour: 'numeric', minute: '2-digit' })
  const blocked = Boolean(info?.money.length)
  const preapproved = info?.preapproved ?? proposal.preapproved
  const notPushed = info?.notPushed ?? proposal.notPushed
  // the server pushes it now, as he pre-approved: no buttons, and it is read again until it is pushed or says why not
  const pending = Boolean(preapproved && !notPushed && !merged && phase !== 'cancelled' && (info ? info.pushing : true))
  useEffect(() => {
    if (!pending || (!session && !chat)) return
    const t = setTimeout(() => setReads((n) => n + 1), 5000)
    return () => clearTimeout(t)
  }, [pending, reads, session, chat])

  return (
    <div className="mt-3 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset">
      <p className="flex items-center gap-2 text-xs font-semibold text-quaternary">
        {ui("Push live")}
        {preapproved && (
          <span title={t('You pre-approved it on its code change card: the screen pushes it live itself, after the same checks as your tap', 'Anh đã duyệt trước ở thẻ sửa code: màn hình tự đẩy lên live sau khi kiểm tra')} className={chip}>
            {t('Pre-approved', 'Đã duyệt trước')}
          </span>
        )}
      </p>
      <a href={proposal.pr} target="_blank" rel="noreferrer" className="mt-1 block text-sm font-semibold break-all text-primary underline-offset-2 hover:underline">
        {info?.title || proposal.title || proposal.pr}
      </a>
      <p className="mt-0.5 text-xs break-all text-tertiary">{proposal.pr.replace('https://github.com/', '')}</p>
      {/* its screenshots, as the Review list shows them; a tap opens one full size, to copy or drag into Google Chat */}
      {Boolean(info?.shots?.length) && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {info!.shots.map((s) => (
            <Thumb key={s.href} shot={s} href={s.src} />
          ))}
        </div>
      )}
      {blocked && !merged && (
        <p className="mt-2 text-sm text-fg-warning-primary">
          {t(
            `This touches a booking or money flow (${info!.money.join(', ')}), so it goes to Leshan, not live from here.`,
            `Thay đổi này chạm tới luồng đặt phòng hoặc thanh toán (${info!.money.join(', ')}), nên cần chuyển Leshan, không đẩy live từ đây.`,
          )}
        </p>
      )}
      {preapproved && notPushed && !merged && !blocked && (
        <p className="mt-2 text-sm text-fg-warning-primary">
          {t('Pre-approved, but not pushed live.', 'Đã duyệt trước nhưng chưa đẩy live.')} {notPushed}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {merged ? (
          <span className="text-sm font-medium text-success-primary">
            {t('Merged', 'Đã merge')}
            {at ? ` ${at}` : ''}. {pushed?.said ?? ''}
          </span>
        ) : phase === 'cancelled' ? (
          <span className="text-sm text-tertiary">{t('Not pushed', 'Chưa đẩy live')}</span>
        ) : pending ? (
          <span role="status" className="text-sm font-medium text-secondary">
            {t('Pushing live, as you pre-approved…', 'Đang đẩy live theo duyệt trước của anh…')}
          </span>
        ) : info && info.state !== 'OPEN' ? (
          <span className="text-sm text-tertiary">
            {t(`This PR is ${info.state.toLowerCase()}.`, `PR này đang ở trạng thái ${info.state.toLowerCase()}.`)}
          </span>
        ) : blocked ? null : (
          <>
            <button
              type="button"
              onClick={push}
              disabled={!info || info.draft || phase === 'pushing'}
              className={cx(button, 'bg-brand-solid text-primary_on-brand shadow-xs hover:bg-brand-solid_hover')}
            >
              {phase === 'pushing' ? t('Pushing…', 'Đang đẩy…') : !info ? t('Checking…', 'Đang kiểm tra…') : ui("Push live")}
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={phase === 'pushing'}
              className={cx(button, 'text-secondary hover:bg-primary_hover')}
            >
              {t('Cancel', 'Hủy')}
            </button>
            {info?.draft && <span className="text-sm text-tertiary">{t('Still a draft on GitHub.', 'PR vẫn đang ở dạng nháp trên GitHub.')}</span>}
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
