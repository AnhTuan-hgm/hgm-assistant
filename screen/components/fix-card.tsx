'use client'

import { useEffect, useState } from 'react'
import { makerOf } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { localeOf, readLang, useT } from '@/lib/i18n'
import { askFirst, minutesOver, minutesSince, usualRange } from '@/lib/proposal.mjs'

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
  const { t } = useT()
  const so = useMinutes(run.since)
  const about = run.usual?.high
  const over = minutesOver(so, run.usual)
  const pct = about ? Math.min(99, Math.round((so / about) * 100)) : 0
  const label = `${so} ${t('min', 'phút')}`
  return (
    <div className={cx('max-w-full py-1', className)}>
      <div className="flex items-center gap-3">
        <div
          role="progressbar"
          aria-label={over ? `${label}, ${over} ${t('min over', 'phút quá dự kiến')}` : label}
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
            {over ? `${over} ${t('min over', 'phút quá')}` : `${pct}%`}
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
// `preapproved`: his Run & push live or Push live when done, his Push live tap made in advance for the PR its job ends
// with (app/api/fix-run); `notPushed`: why nothing went live, a job that stopped or ended with no PR (lib/brain.mjs)
export type FixProposal = { id: string; kind: 'fix'; repo: string; ask: string; by?: string; size?: string; usual?: Usual; ran?: string; done?: string; cancelled?: string; replaced?: string; auto?: boolean; preapproved?: string; notPushed?: string }

const time = (ms: number, lang = 'en') => new Date(ms).toLocaleTimeString(localeOf(lang), { hour: 'numeric', minute: '2-digit' })

const SIZE_VI: Record<string, string> = { simple: 'Đơn giản', medium: 'Trung bình', complex: 'Phức tạp' }

const button =
  'rounded-lg px-3.5 py-2 text-sm font-semibold outline-focus-ring transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
const secondary = 'bg-primary text-secondary shadow-xs ring-1 ring-primary ring-inset hover:bg-primary_hover hover:text-primary'
export const chip = 'rounded-full bg-utility-brand-50 px-1.5 py-px text-[11px] font-semibold text-utility-brand-700 ring-1 ring-utility-brand-200 ring-inset'

/**
 * A code change the brain proposes. Only a tap on Run starts it: `/fix <repo> <ask>` as a scoped job in the hub that
 * branches, changes, checks and opens a PR, never a merge. Its progress streams into the chat under this card. Never spoken.
 * Run & push live starts it the same way and pre-approves its PR, as Push live when done does for a job already running
 * (AnhTuan's Loom, 2026-11-26: "pretty annoying ... a card and push live"): once the job ends, the server pushes its PR
 * live with the checks of his Push live tap, and its Push live card says how that went.
 */
// onRefresh: ask the chat whether the change is still needed and still right (app/page.tsx), while it waits for Run.
// onRun: his tap on Run, Run & push live or Push live when done, which stops the reply being spoken in that chat page
// (app/page.tsx; AnhTuan, 2026-11-27: "when I tap run the card, the agent should stop speaking").
// `chat` in place of `session`: the card on My to-do, where no page has its chat open (app/todo/page.tsx).
export function FixCard({ session, chat, proposal, onRefresh, onRun }: { session: string; chat?: string; proposal: FixProposal; onRefresh?: () => void; onRun?: () => void }) {
  const { lang, t } = useT()
  const [ran, setRan] = useState<string | null>(proposal.ran ?? null)
  const [waiting, setWaiting] = useState(false) // tapped mid-reply: it starts when that reply ends (app/api/fix-run)
  const [preTap, setPre] = useState<string | null>(null)
  const pre = preTap ?? proposal.preapproved ?? null // the card as the page has it now counts too (job end, app/page.tsx)
  // 'run' and 'push': starting from Run or from Run & push live (or Push live when done)
  const [phase, setPhase] = useState<'ready' | 'run' | 'push' | 'cancelled'>(proposal.cancelled ? 'cancelled' : 'ready')
  const [error, setError] = useState('')
  const starting = phase === 'run' || phase === 'push'

  // his Cancel stays: the card is put away on the server too, and its agent is told (app/api/card-cancel)
  const cancel = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur()
    setPhase('cancelled')
    const failed = () =>
      setError(readLang() === 'vi' ? 'Đã hủy ở đây nhưng máy chủ chưa lưu được. Vui lòng thử lại.' : 'Cancelled here, but the screen did not keep it. Try again.')
    fetch('/api/card-cancel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...(session ? { session } : { chat }), proposal: proposal.id }) })
      .then((r) => !r.ok && failed())
      .catch(failed)
  }

  // Run, or with `push` Run & push live; on a job already running, Push live when done (app/api/fix-run)
  const run = (push: boolean) => async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur() // holding Space to talk must not press it again
    onRun?.()
    setPhase(push ? 'push' : 'run')
    setError('')
    const vi = readLang() === 'vi'
    try {
      const r = await fetch('/api/fix-run', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...(session ? { session } : { chat }), proposal: proposal.id, ...(push && { push: true }) }),
      })
      const j = await r.json()
      if (r.ok || j.ran) {
        setRan(j.ran)
        if ('waiting' in j) setWaiting(Boolean(j.waiting))
        if (j.preapproved) setPre(j.preapproved)
      } else setError(j.error ?? (ran ? (vi ? 'Chưa duyệt trước.' : 'Not pre-approved.') : (vi ? 'Chưa chạy.' : 'Not started.')))
    } catch {
      setError(
        vi
          ? `Không kết nối được máy chủ. ${ran ? 'Chưa duyệt trước.' : 'Chưa chạy.'}`
          : `Could not reach the server. ${ran ? 'Not pre-approved.' : 'Not started.'}`,
      )
    }
    setPhase('ready')
  }

  const dev = makerOf(proposal)
  const { size, usual, done, notPushed } = proposal
  const first = askFirst(proposal.ask)
  const replaced = Boolean(proposal.replaced) && !ran // a newer card for this repo replaced it; no Run, no Refresh
  // "Medium · Leo usually 8 to 15 min, 6 jobs"; no line without a size or a range, and never a guessed one
  const sizing = [
    size && (lang === 'vi' ? (SIZE_VI[size.toLowerCase()] ?? size) : size[0].toUpperCase() + size.slice(1)),
    usual &&
      (lang === 'vi'
        ? `${dev} thường mất ${usualRange(usual).replace(/ to /g, '–').replace(/ min$/, ' phút')}, ${usual.n} lượt${usual.sized ? '' : ' mọi kích cỡ'}`
        : `${dev} usually ${usualRange(usual)}, ${usual.n} jobs${usual.sized ? '' : ' of any size'}`),
  ].filter(Boolean)
  // once it ran: when it is usually done by (the top of the range), or how long it took
  const when = !ran
    ? ''
    : done
      ? lang === 'vi'
        ? ` Mất ${Math.max(1, Math.round((Date.parse(done) - Date.parse(ran)) / 60_000))} phút.`
        : ` Took ${Math.max(1, Math.round((Date.parse(done) - Date.parse(ran)) / 60_000))} min.`
      : usual
        ? lang === 'vi'
          ? ` Thường xong trước ${time(Date.parse(ran) + usual.high * 60_000, lang)}.`
          : ` Usually done by ${time(Date.parse(ran) + usual.high * 60_000, lang)}.`
        : ''

  return (
    <div className="mt-3 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset">
      <p className="flex items-center gap-2 text-xs font-semibold text-quaternary">
        {t('Code change', 'Thay đổi code')} · {dev}
        {proposal.auto && (
          <span title={t('Simple, so it started on its own; Push live is still your tap', 'Thay đổi đơn giản nên tự chạy; Push live vẫn do anh bấm')} className={chip}>
            {t('Auto', 'Tự chạy')}
          </span>
        )}
        {pre && (
          <span title={t('Your Push live tap, made in advance: its PR goes live once the job ends, after the same checks', 'Anh đã duyệt trước: PR sẽ tự động push live khi chạy xong sau khi qua các bước kiểm tra')} className={chip}>
            {t('Pre-approved', 'Đã duyệt trước')}
          </span>
        )}
      </p>
      <p className="mt-1 text-sm font-semibold text-primary">{proposal.repo}</p>
      {sizing.length > 0 && <p className="mt-0.5 text-xs text-tertiary">{sizing.join(' · ')}</p>}
      {/* the ask's first sentence alone; the full ask under Details (the /fix ask is unchanged) */}
      <p className="mt-2 text-md font-semibold text-primary">{first}</p>
      <details className="mt-2 text-sm text-tertiary">
        <summary className="cursor-pointer font-medium text-secondary">{t('Details', 'Chi tiết')}</summary>
        <p className="mt-2 text-sm whitespace-pre-wrap text-secondary">{proposal.ask}</p>
      </details>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {ran ? (
          <>
            <span className="text-sm font-medium text-success-primary">
              {waiting
                ? t('Starts when this reply ends.', 'Sẽ bắt đầu khi câu trả lời này kết thúc.')
                : lang === 'vi'
                  ? `Đã bắt đầu ${proposal.auto ? 'tự động ' : ''}${time(Date.parse(ran), lang)}.${when}`
                  : `Started ${proposal.auto ? 'on its own ' : ''}${time(Date.parse(ran), lang)}.${when}`}{' '}
              {t('It branches, checks and opens a PR;', 'Tự tạo nhánh, kiểm tra và mở PR;')}{' '}
              {pre
                ? t('once it ends, the screen pushes that PR live, as your Push live tap does.', 'khi xong, màn hình sẽ tự push live PR đó theo duyệt trước của anh.')
                : t('it never merges.', 'không bao giờ tự merge.')}
            </span>
            {/* a job under way, his Run's or one that started on its own: his Push live made in advance */}
            {!pre && !done && (
              <button
                type="button"
                onClick={run(true)}
                disabled={(!session && !chat) || starting}
                title={t('Push its PR live once the job ends, after the same checks as your Push live tap', 'Push PR lên live ngay khi xong sau khi qua bước kiểm tra')}
                className={cx(button, secondary)}
              >
                {starting ? t('Saving…', 'Đang lưu…') : t('Push live when done', 'Xong thì Push live')}
              </button>
            )}
          </>
        ) : replaced ? (
          <span className="text-sm text-tertiary">{t('Replaced by the newer card below', 'Đã được thay bằng thẻ mới hơn bên dưới')}</span>
        ) : phase === 'cancelled' ? (
          <span className="text-sm text-tertiary">{t('Not run', 'Chưa chạy')}</span>
        ) : (
          <>
            <button
              type="button"
              onClick={run(false)}
              disabled={(!session && !chat) || starting}
              className={cx(button, 'bg-brand-solid text-primary_on-brand shadow-xs hover:bg-brand-solid_hover')}
            >
              {phase === 'run' ? t('Starting…', 'Đang chạy…') : t('Run', 'Chạy')}
            </button>
            <button
              type="button"
              onClick={run(true)}
              disabled={(!session && !chat) || starting}
              title={t('Run it, then push its PR live once the job ends, after the same checks as your Push live tap', 'Chạy rồi tự động push PR lên live khi hoàn tất')}
              className={cx(button, secondary)}
            >
              {phase === 'push' ? t('Starting…', 'Đang chạy…') : t('Run & push live', 'Chạy & push live')}
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={starting}
              className={cx(button, 'text-secondary hover:bg-primary_hover')}
            >
              {t('Cancel', 'Hủy')}
            </button>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={starting}
                title={t('Ask whether this change is still needed and still right', 'Hỏi xem thay đổi này còn cần thiết và đúng không')}
                className={cx(button, 'text-secondary hover:bg-primary_hover')}
              >
                {t('Refresh', 'Làm mới')}
              </button>
            )}
          </>
        )}
      </div>
      {pre && notPushed && <p className="mt-2 text-sm text-fg-warning-primary">{notPushed}</p>}
      {error && (
        <p role="alert" className="mt-2 text-sm text-error-primary">
          {error}
        </p>
      )}
    </div>
  )
}
