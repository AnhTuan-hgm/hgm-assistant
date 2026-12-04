'use client'

import { useEffect, useState } from 'react'
import { GitPullRequest, XClose } from '@untitledui/icons'
import { AGENTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { retryFace } from '@/lib/face.mjs'
import { agoText, localeOf, readLang, useT } from '@/lib/i18n'

export type Shot = { href: string; src: string; alt: string }
type PR = { url: string; repo: string; number: number; title: string; createdAt: string; draft: boolean; conflict: boolean; dev: string; summary: string; shots: Shot[] }
type Review = { items: PR[]; errors: string[]; at: string; error?: string }
type Pushed = { mergedAt: string; said: string }

const button =
  'rounded-lg px-3.5 py-2 text-sm font-semibold outline-focus-ring transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

/** The Review list (lib/review.mjs), read when the AI page opens and when he asks again; the old list stays meanwhile. */
export function useReview() {
  const [review, setReview] = useState<Review | null>(null)
  const [reading, setReading] = useState(true)
  const read = (fresh: boolean) => {
    const vi = readLang() === 'vi'
    return fetch(`/api/review${fresh ? '?fresh=1' : ''}`)
      .then(async (r) => {
        const j = await r.json()
        setReview(r.ok ? j : { items: [], errors: [], at: '', error: j.error ?? (vi ? 'Không đọc được danh sách PR.' : 'Could not read the PRs.') })
      })
      .catch(() => setReview({ items: [], errors: [], at: '', error: vi ? 'Không kết nối được máy chủ.' : 'Could not reach the server.' }))
      .finally(() => setReading(false))
  }
  useEffect(() => void read(false), [])
  const load = (fresh = false) => {
    setReading(true)
    read(fresh)
  }
  // His × on a row (AnhTuan's Loom, 2026-11-05): off the list at once, and kept as review:<url> (lib/dismissed.mjs, not
  // done), which lib/review.mjs leaves out from then on. Only the list: the PR stays open on GitHub. Not kept, it comes back.
  const remove = (pr: PR) => {
    setReview((cur) => cur && { ...cur, items: cur.items.filter((p) => p.url !== pr.url) })
    fetch('/api/todo/dismiss', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: `review:${pr.url}`, text: pr.title }) })
      .then((r) => {
        if (!r.ok) throw new Error()
      })
      .catch(() => read(false))
  }
  return { review, reading, load, remove }
}

/**
 * A screenshot from the PR body; one the page cannot load (another site's, signed in only) is a link instead. `href`:
 * where a tap opens it, the PR body's link unless given (a Push live card and a Chat draft open the image itself, full
 * size, so Copy image and a drag into Google Chat work: components/push-card.tsx, draft-card.tsx).
 */
export function Thumb({ shot, href = shot.href }: { shot: Shot; href?: string }) {
  const { t } = useT()
  const [bad, setBad] = useState(false)
  const alt = shot.alt || t('Screenshot', 'Ảnh chụp màn hình')
  return (
    <a href={href} target="_blank" rel="noreferrer" title={alt} className="shrink-0 rounded-md outline-focus-ring focus-visible:outline-2">
      {bad ? (
        <span className="flex h-20 items-center rounded-md px-3 text-xs text-tertiary ring-1 ring-secondary ring-inset">{alt}</span>
      ) : (
        <img
          src={shot.src}
          alt={alt}
          loading="lazy"
          onError={() => setBad(true)}
          className="h-20 w-auto max-w-40 rounded-md object-cover object-top ring-1 ring-secondary"
        />
      )}
    </a>
  )
}

/**
 * One open PR: its developer's face, title, repo, age and a line from its body, its screenshots, a Conflict flag, and his
 * Push live, which runs the same check as a Push live card (lib/push.mjs): a PR that touches a booking or money flow is
 * refused and goes to Leshan, and the reason shows here.
 */
function Row({ pr, onRemove }: { pr: PR; onRemove: () => void }) {
  const { lang, t } = useT()
  const [pushing, setPushing] = useState(false)
  const [pushed, setPushed] = useState<Pushed | null>(null)
  const [error, setError] = useState('')
  const dev = AGENTS.find((a) => a.id === pr.dev)
  const push = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur() // holding Space to talk must not press it again
    setPushing(true)
    setError('')
    const vi = readLang() === 'vi'
    try {
      const r = await fetch('/api/review', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pr: pr.url }) })
      const j = await r.json()
      if (r.ok) setPushed(j.pushed)
      else setError(j.error ?? (vi ? 'Chưa push live được.' : 'Not pushed.'))
    } catch {
      setError(vi ? 'Không kết nối được máy chủ. Chưa push live.' : 'Could not reach the server. Not pushed.')
    }
    setPushing(false)
  }
  const at = pushed && new Date(pushed.mergedAt).toLocaleTimeString(localeOf(lang), { hour: 'numeric', minute: '2-digit' })
  return (
    <li className={cx('flex gap-3 rounded-xl p-3 ring-1 ring-secondary ring-inset', pushed && 'opacity-60')}>
      <img src={`/agents/${pr.dev}.webp`} alt="" onError={retryFace} className="size-8 shrink-0 rounded-full bg-secondary" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <a href={pr.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 text-sm font-semibold break-words text-primary underline-offset-2 hover:underline">
            {pr.title}
          </a>
          {pr.conflict && (
            <span className="shrink-0 rounded-full bg-utility-red-50 px-1.5 py-px text-[11px] font-semibold text-utility-red-700 ring-1 ring-utility-red-200 ring-inset">
              {t('Conflict', 'Xung đột')}
            </span>
          )}
          {pr.draft && (
            <span className="shrink-0 rounded-full bg-secondary px-1.5 py-px text-[11px] font-semibold text-tertiary ring-1 ring-secondary ring-inset">
              {t('Draft', 'Nháp')}
            </span>
          )}
          <button
            type="button"
            onClick={onRemove}
            aria-label={t('Remove from Review', 'Ẩn khỏi Duyệt PR')}
            title={t('Remove from Review. The PR stays open on GitHub.', 'Ẩn khỏi danh sách Duyệt PR. PR vẫn mở trên GitHub.')}
            className="-my-1 -mr-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-tertiary outline-focus-ring hover:bg-primary_hover hover:text-error-primary focus-visible:outline-2"
          >
            <XClose aria-hidden="true" className="size-4" />
          </button>
        </div>
        <p className="mt-0.5 text-xs text-tertiary">
          {dev?.name ?? pr.dev} · {pr.repo.split('/')[1]} #{pr.number} · {t('opened', 'đã mở')} {agoText(pr.createdAt, lang)}
        </p>
        {pr.summary && <p className="mt-1 line-clamp-2 text-sm text-secondary">{pr.summary}</p>}
        {pr.shots.length > 0 && (
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {pr.shots.map((s) => (
              <Thumb key={s.href} shot={s} />
            ))}
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {pushed ? (
            <span className="text-sm font-medium text-success-primary">
              {t('Merged', 'Đã merge')} {at}. {pushed.said}
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={push}
                disabled={pr.draft || pr.conflict || pushing}
                className={cx(button, 'bg-brand-solid text-primary_on-brand shadow-xs hover:bg-brand-solid_hover')}
              >
                {pushing ? t('Pushing…', 'Đang đẩy…') : t('Push live', 'Đưa lên live')}
              </button>
              {pr.conflict && (
                <span className="text-sm text-tertiary">
                  {t(`It conflicts with main: ${dev?.name ?? 'its developer'} fixes that first.`, `Bị xung đột với main: ${dev?.name ?? 'lập trình viên'} cần xử lý trước.`)}
                </span>
              )}
              {pr.draft && !pr.conflict && <span className="text-sm text-tertiary">{t('Still a draft on GitHub.', 'PR vẫn đang ở dạng nháp trên GitHub.')}</span>}
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-error-primary">
            {error}
          </p>
        )}
      </div>
    </li>
  )
}

/**
 * Every open PR in the team's repos, oldest first (AnhTuan, 2026-10-30), for him to review and push live. `page`: its own
 * page, the Review tab (app/review), headed as My to-do's page is.
 */
export function ReviewList({ review, reading, load, remove, className, page }: ReturnType<typeof useReview> & { className?: string; page?: boolean }) {
  const { lang, t } = useT()
  const count = review ? review.items.length : '…'
  return (
    <section aria-label={t('Review', 'Duyệt PR')} className={className}>
      <div className="flex items-center gap-2">
        {page ? (
          <h1 className="flex flex-1 items-center gap-3 text-display-xs font-semibold text-primary">
            <GitPullRequest aria-hidden="true" className="size-6 text-fg-quaternary" />
            {t('Review', 'Duyệt PR')} <span className="text-md font-normal text-tertiary">{count}</span>
          </h1>
        ) : (
          <h2 className="flex-1 text-sm font-semibold text-primary">
            {t('Review', 'Duyệt PR')} <span className="font-normal text-tertiary">· {count}</span>
          </h2>
        )}
        <button
          type="button"
          disabled={reading}
          onClick={() => load(true)}
          className="shrink-0 cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-50"
        >
          {reading ? t('Reading…', 'Đang đọc…') : t('Read again', 'Đọc lại')}
        </button>
      </div>
      <p className="mt-1 text-xs text-tertiary">
        {t("Every open PR in the team's repos, oldest first", 'Mọi PR đang mở trong các repo của team, cũ nhất trước')}
        {review?.at ? (lang === 'vi' ? `. Đọc từ GitHub ${agoText(review.at, lang)}.` : `. Read from GitHub ${agoText(review.at, lang)}.`) : '.'}
      </p>
      {review?.error && <p className="mt-2 text-sm text-error-primary">{review.error}</p>}
      {review?.errors.map((e) => (
        <p key={e} className="mt-1 text-xs text-error-primary">
          {t('Not read:', 'Không đọc được:')} {e}
        </p>
      ))}
      {!review && <p className="mt-2 text-sm text-tertiary">{t('Reading GitHub…', 'Đang đọc GitHub…')}</p>}
      {review && !review.error && review.items.length === 0 && <p className="mt-2 text-sm text-tertiary">{t('No open PRs.', 'Không có PR nào đang mở.')}</p>}
      {!!review?.items.length && (
        <ul className="mt-3 flex flex-col gap-2">
          {review.items.map((pr) => (
            <Row key={pr.url} pr={pr} onRemove={() => remove(pr)} />
          ))}
        </ul>
      )}
    </section>
  )
}
