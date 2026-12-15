'use client'

import { useEffect, useState } from 'react'
import { Check, ChevronRight, Copy01, RefreshCw01 } from '@untitledui/icons'
import { Mark } from '@/components/agent-orbit'
import { AGENTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { agoText, readLang, useT, type Lang } from '@/lib/i18n'

type Row = { who: string; what: string; status: string; link: string; key: string }
type Summary = { today: Row[]; yesterday: Row[]; at: string | null; note: string; working: boolean; error: string }

const asText = (s: Summary, status: (r: Row) => string, lang: Lang) =>
  (
    [
      [lang === 'vi' ? 'Hôm nay' : 'Today', s.today],
      [lang === 'vi' ? 'Hôm qua' : 'Yesterday', s.yesterday],
    ] as const
  )
    .map(([day, rows]) => `${day}\n${rows.map((r) => `- ${r.who}: ${r.what} (${status(r)})${r.link ? ` ${r.link}` : ''}`).join('\n') || (lang === 'vi' ? '- Chưa có ghi nhận' : '- Nothing recorded')}`)
    .join('\n\n')

/**
 * His work summary (lib/summary.mjs; AnhTuan's Loom, 2026-10-28: "a type of summary ... when I click on it it will show a
 * table display"): a table per day of who did what and where it stands, with Copy for telling the team himself. Nothing
 * is sent from here. Its own page under My to-do in the sidebar (app/summary) and Sophia's Team summary tab on the AI page
 * (components/agent-orbit.tsx, AnhTuan's Loom, 2026-12-02), both `page`: open, no toggle; else closed
 * until he opens it.
 */
export function DaySummary({ page = false, title }: { page?: boolean; title?: string }) {
  const { lang, t } = useT()
  const [open, setOpen] = useState(page)
  const [sum, setSum] = useState<Summary | null>(null)
  const [fresh, setFresh] = useState(0) // his Refresh taps
  const [copied, setCopied] = useState(false)
  const [ticked, setTicked] = useState<Set<string>>(() => new Set()) // shown done at once, before the server says so
  const statusOf = (r: Row) => (ticked.has(r.key) ? (lang === 'vi' ? 'xong' : 'done') : r.status)

  /**
   * His Done tick on a row (AnhTuan's Loom "Request to Review Summary Table Updates", 2026-11-05): kept as a ticked line
   * (lib/dismissed.mjs) under the row's key, so the row stays done when Sophia makes the table again. No un-tick.
   */
  const tick = (r: Row) => {
    const vi = readLang() === 'vi'
    setTicked((s) => new Set(s).add(r.key))
    fetch('/api/todo/dismiss', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: r.key, text: `${r.who}: ${r.what}`, done: true }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(vi ? `Không lưu được dấu tích (${res.status}). Vui lòng thử lại.` : `The tick did not save (${res.status}). Try again.`)
      })
      .catch((e: Error) => {
        setTicked((s) => {
          const left = new Set(s)
          left.delete(r.key)
          return left
        })
        setSum((cur) => cur && { ...cur, error: e.message })
      })
  }

  useEffect(() => {
    if (!open) return
    let gone = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const vi = readLang() === 'vi'
    const load = (force: boolean) =>
      fetch(`/api/todo/summary${force ? '?fresh=1' : ''}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(vi ? `Không tải được bảng tổng kết (${r.status}).` : `The summary did not load (${r.status}).`))))
        .then((s: Summary) => {
          if (gone) return
          setSum(s)
          if (s.working) timer = setTimeout(() => load(false), 4000) // Sophia is writing it: ask again
        })
        .catch((e: Error) => !gone && setSum((cur) => ({ today: [], yesterday: [], at: null, note: '', ...cur, working: false, error: e.message })))
    load(fresh > 0)
    return () => {
      gone = true
      clearTimeout(timer)
    }
  }, [open, fresh])

  const day = (dayTitle: string, rows: Row[]) => (
    <div key={dayTitle} className="mt-3">
      <h3 className="px-3 pb-1 text-xs font-semibold text-tertiary">
        {dayTitle} <span className="font-normal">· {rows.length}</span>
      </h3>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-120 table-fixed text-left text-sm">
            <thead className="text-xs text-tertiary">
              <tr>
                <th className="w-32 px-3 py-1.5 font-medium">{t('Who', 'Ai')}</th>
                <th className="px-3 py-1.5 font-medium">{t('What', 'Việc gì')}</th>
                <th className="w-48 px-3 py-1.5 font-medium">{t('Status', 'Trạng thái')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const a = AGENTS.find((x) => x.name === r.who)
                const status = statusOf(r)
                const done = /^(done|xong)/i.test(status)
                const tone = done ? 'text-fg-success-primary' : /^blocked/i.test(status) ? 'text-error-primary' : 'text-fg-warning-primary'
                return (
                  <tr key={i} className="border-t border-secondary align-top">
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="flex items-center gap-2">
                        {a && <Mark agent={a} className="size-6 shrink-0" />}
                        <span className="font-medium text-primary">{r.who}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2 text-secondary">
                      {r.what}
                      {r.link && (
                        <>
                          {' '}
                          <a href={r.link} target="_blank" rel="noreferrer" className="text-brand-secondary underline underline-offset-2 hover:text-brand-secondary_hover">
                            {t('Open', 'Mở')}
                          </a>
                        </>
                      )}
                    </td>
                    <td className="px-3 py-1">
                      <span className="flex items-start gap-1">
                        {done ? (
                          <span aria-hidden="true" className="size-8 shrink-0" />
                        ) : (
                          <button
                            type="button"
                            onClick={() => tick(r)}
                            aria-label={`${t('Done', 'Xong')}: ${r.who}: ${r.what.slice(0, 80)}`}
                            title={t('Done', 'Xong')}
                            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-tertiary outline-focus-ring hover:bg-white/8 hover:text-fg-success-primary focus-visible:outline-2"
                          >
                            <Check aria-hidden="true" className="size-4" />
                          </button>
                        )}
                        <span className={cx('py-1 font-medium', tone)}>{status}</span>
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-3 text-sm text-tertiary">{t('Nothing recorded.', 'Chưa có ghi nhận nào.')}</p>
      )}
    </div>
  )

  const button =
    'flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-40'
  return (
    <section aria-label={title ?? t('Summary', 'Tổng kết')} className={cx(!page && 'mt-6 border-t border-secondary pt-3')}>
      <div className="flex flex-wrap items-center gap-2 px-3">
        {/* a card's title, its Refresh and Copy on the same row (Sophia's Team summary tab) */}
        {title && <h2 className="text-sm font-semibold text-primary">{title}</h2>}
        {!page && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="-ml-1 flex cursor-pointer items-center gap-1.5 rounded-lg px-1 py-1 text-md font-semibold text-primary outline-focus-ring focus-visible:outline-2"
          >
            <ChevronRight aria-hidden="true" className={cx('size-4 text-tertiary transition-transform', open && 'rotate-90')} />
            {t('Summary', 'Tổng kết')}
            <span className="text-sm font-normal text-tertiary">· {t('yesterday and today', 'hôm qua và hôm nay')}</span>
          </button>
        )}
        {open && sum && (
          <span className="ml-auto flex items-center gap-1">
            <span className="text-xs text-tertiary">
              {sum.working ? t('Sophia is writing it…', 'Sophia đang tổng hợp…') : sum.at ? (lang === 'vi' ? `Sophia soạn ${agoText(sum.at, lang)}` : `By Sophia, ${agoText(sum.at, lang)}`) : ''}
            </span>
            <button type="button" disabled={sum.working} onClick={() => setFresh((n) => n + 1)} className={button}>
              <RefreshCw01 aria-hidden="true" className="size-4" />
              {t('Refresh', 'Làm mới')}
            </button>
            <button
              type="button"
              onClick={() =>
                navigator.clipboard.writeText(asText(sum, statusOf, lang)).then(() => {
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                })
              }
              className={button}
            >
              {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy01 aria-hidden="true" className="size-4" />}
              {copied ? t('Copied', 'Đã chép') : t('Copy', 'Sao chép')}
            </button>
          </span>
        )}
      </div>
      {open && (
        <div className="pb-4">
          {!sum && <p className="px-3 pt-2 text-sm text-tertiary">{t('Loading…', 'Đang tải…')}</p>}
          {sum?.error && <p className="px-3 pt-2 text-sm text-error-primary">{sum.error}</p>}
          {sum?.note && <p className="px-3 pt-2 text-xs text-tertiary">{sum.note}</p>}
          {sum && !sum.at && sum.working && <p className="px-3 pt-2 text-sm text-tertiary">{t('Sophia is going through yesterday and today…', 'Sophia đang rà soát công việc hôm qua và hôm nay…')}</p>}
          {sum?.at && (
            <>
              {day(t('Today', 'Hôm nay'), sum.today)}
              {day(t('Yesterday', 'Hôm qua'), sum.yesterday)}
            </>
          )}
        </div>
      )}
    </section>
  )
}
