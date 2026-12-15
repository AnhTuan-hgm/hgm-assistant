'use client'

import { useEffect, useState } from 'react'
import { cx } from '@/lib/cx'
import { localeOf, readLang, useT } from '@/lib/i18n'
import { findMentions } from '@/lib/mentions.mjs'
import { shotSrc } from '@/lib/proposal.mjs'
import { Thumb } from '@/components/review-list'

export type Sent = { name: string; text: string; createTime: string; dryRun?: boolean }
// `image`: a team PR's screenshot (lib/proposal.mjs shotFile) that his Send uploads with the text
export type Proposal = { id: string; space: string; text: string; image?: string; sent?: Sent; cancelled?: string }

/** A draft's screenshot as it goes with the message: a tap opens it full size (components/review-list.tsx Thumb). */
export function DraftShot({ image, className }: { image?: string; className?: string }) {
  const { t } = useT()
  if (!image) return null
  const src = shotSrc(image)
  return (
    <div className={className}>
      <Thumb shot={{ href: image, src, alt: t('Screenshot sent with this message', 'Ảnh chụp gửi kèm tin nhắn này') }} href={src} />
    </div>
  )
}

type Recipient = { label: string; sendable: boolean; members?: { id: string; name: string }[]; sent: Sent | null }

const button =
  'rounded-lg px-3.5 py-2 text-sm font-semibold outline-focus-ring transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

/**
 * A Google Chat draft from the brain. The recipient label comes from the server, which checks it with Google; the
 * text is editable; only a tap on Send posts it, exactly as shown. Never spoken.
 */
// onRefresh: ask the chat whether the draft is still needed and still right (app/page.tsx), while it waits for Send.
// `chat` in place of `session`: the card on My to-do, where no page has its chat open (app/todo/page.tsx).
export function DraftCard({ session, chat, proposal, onRefresh }: { session: string; chat?: string; proposal: Proposal; onRefresh?: () => void }) {
  const { lang, t } = useT()
  const [text, setText] = useState(proposal.sent?.text ?? proposal.text)
  const [recipient, setRecipient] = useState<Recipient | null>(null)
  const [sent, setSent] = useState<Sent | null>(proposal.sent ?? null)
  const [phase, setPhase] = useState<'ready' | 'sending' | 'cancelled'>(proposal.cancelled ? 'cancelled' : 'ready')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!session && !chat) return
    let gone = false
    const vi = readLang() === 'vi'
    const who = session ? `session=${encodeURIComponent(session)}` : `chat=${encodeURIComponent(chat ?? '')}`
    fetch(`/api/chat-send?${who}&proposal=${encodeURIComponent(proposal.id)}`)
      .then(async (r) => {
        const j = await r.json()
        if (gone) return
        if (!r.ok) return setError(j.error ?? (vi ? 'Không kiểm tra được người nhận.' : 'Could not check who this goes to.'))
        setRecipient(j)
        if (j.sent) setSent(j.sent)
      })
      .catch(() => !gone && setError(vi ? 'Không kết nối được máy chủ.' : 'Could not reach the server.'))
    return () => {
      gone = true
    }
  }, [session, chat, proposal.id])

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

  const send = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur() // holding Space to talk must not press it again
    setPhase('sending')
    setError('')
    const vi = readLang() === 'vi'
    try {
      const r = await fetch('/api/chat-send', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(session ? { session, proposal: proposal.id, text } : { chat, proposal: proposal.id, text }),
      })
      const j = await r.json()
      if (r.ok) setSent(j.sent)
      else setError(j.error ?? (vi ? 'Chưa gửi được.' : 'Not sent.'))
    } catch {
      setError(vi ? 'Không kết nối được máy chủ. Chưa gửi.' : 'Could not reach the server. Not sent.')
    }
    setPhase('ready')
  }

  const at = sent && new Date(sent.createTime).toLocaleTimeString(localeOf(lang), { hour: 'numeric', minute: '2-digit' })
  // who Send will tag: each "@First Last" naming one member of the space (lib/mentions.mjs); other names go as plain text
  const tags = [...new Map(findMentions(text, recipient?.members ?? []).map((m) => [m.id, m.name])).values()]

  return (
    <div className="mt-3 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset">
      <p className="text-xs font-semibold text-quaternary">{t('Google Chat draft', 'Bản nháp Google Chat')}</p>
      <p className="mt-1 text-sm font-semibold text-primary">
        {t('To', 'Gửi tới')} {recipient?.label ?? (error ? t('unknown', 'không rõ') : t('checking…', 'đang kiểm tra…'))}
      </p>
      {sent ? (
        <p className="mt-2 text-md whitespace-pre-wrap text-secondary">{sent.text}</p>
      ) : (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={phase !== 'ready'}
          rows={Math.min(8, text.split('\n').length + 1)}
          aria-label={t('Message to send', 'Tin nhắn sẽ gửi')}
          className="mt-2 w-full resize-y rounded-lg bg-primary px-3.5 py-2.5 text-md text-primary shadow-xs ring-1 ring-primary ring-inset outline-hidden focus:ring-2 focus:ring-brand disabled:opacity-60"
        />
      )}
      <DraftShot image={proposal.image} className="mt-2" />
      {!sent && tags.length > 0 && (
        <p className="mt-1.5 text-sm text-tertiary">
          {t('Tags', 'Gắn thẻ')} <span className="font-semibold text-brand-secondary">{tags.map((name) => `@${name}`).join(', ')}</span>
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {sent ? (
          <span className="text-sm font-medium text-success-primary">
            {t('Sent', 'Đã gửi')} {at}
            {sent.dryRun ? t(' (dry run)', ' (chạy thử)') : ''}
          </span>
        ) : phase === 'cancelled' ? (
          <span className="text-sm text-tertiary">{t('Not sent', 'Chưa gửi')}</span>
        ) : (
          <>
            <button
              type="button"
              onClick={send}
              disabled={!recipient?.sendable || phase === 'sending' || !text.trim()}
              className={cx(button, 'bg-brand-solid text-primary_on-brand shadow-xs hover:bg-brand-solid_hover')}
            >
              {phase === 'sending' ? t('Sending…', 'Đang gửi…') : t('Send', 'Gửi')}
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={phase === 'sending'}
              className={cx(button, 'text-secondary hover:bg-primary_hover')}
            >
              {t('Cancel', 'Hủy')}
            </button>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={phase === 'sending'}
                title={t('Ask whether this message is still needed and still right', 'Hỏi xem tin nhắn này còn cần thiết và đúng không')}
                className={cx(button, 'text-secondary hover:bg-primary_hover')}
              >
                {t('Refresh', 'Làm mới')}
              </button>
            )}
            {recipient && !recipient.sendable && (
              <span className="text-sm text-tertiary">{t("Can't confirm who this goes to, so Send is off.", 'Không xác minh được người nhận nên nút Gửi đã tắt.')}</span>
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
