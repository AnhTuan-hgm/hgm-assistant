'use client'

/* eslint-disable @next/next/no-img-element -- avatars come from Google and images from /api/gchat/attachment behind the
   guard; next/image would fetch both again through its optimizer */
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, File04, LinkExternal01, Microphone01, Paperclip, Send01, StopCircle, VideoRecorder } from '@untitledui/icons'
import { Tray, useUploads } from '@/components/attachments'
import { cx } from '@/lib/cx'
import type { Lang } from '@/lib/frame'
import { localeOf, readLang, useT } from '@/lib/i18n'
import { Recognizer } from '@/lib/recognizer'

type Msg = {
  name: string
  sender: { name: string; avatar: string | null; me: boolean }
  text: string
  time: string
  attachments: { index: number; name: string; type: string; media: boolean }[]
  reactions: { emoji: string; count: number }[]
}

const EMOJI = ['👍', '❤️', '😂', '🎉', '🙏', '👀'] // lib/gchat.mjs REACTIONS (that file reads the disk, so the page cannot import it)

const time = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleString(localeOf(lang), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const tool =
  'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2'
const media = (m: Msg, i: number) => `/api/gchat/attachment?message=${encodeURIComponent(m.name)}&index=${i}`

/**
 * One space (the Chat view, the TEAM orbit): its latest messages (checked again every 10 seconds) and the reply box. A
 * message shows its reactions, and his tap on an emoji under it adds his (AnhTuan's Loom, 2026-10-23); the mic beside
 * the box types what he says into it, for him to read before Send. `onSent` lets the orbit recount at once; `fill` is a
 * draft Claude wrote there, put in the box unsent.
 */
export function Thread({
  space,
  label,
  uri,
  onBack,
  backLabel,
  onSent,
  fill,
}: {
  space: string
  label: string
  uri: string | null
  onBack: () => void
  backLabel?: string
  onSent?: () => void
  fill?: { text: string; n: number } | null
}) {
  const { lang, t } = useT()
  const [msgs, setMsgs] = useState<Msg[] | null>(null)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [note, setNote] = useState('') // the reply box's own message: a send, upload or Meet problem, or the Meet sign-in
  const { tray, setTray, uploading, upload, accept } = useUploads(setNote)
  const [dropping, setDropping] = useState(false) // files are being dragged over the thread
  const box = useRef<HTMLTextAreaElement>(null)
  const pick = useRef<HTMLInputElement>(null)
  const request = useRef(crypto.randomUUID()) // kept until a send works, so a retry cannot post twice
  const end = useRef<HTMLDivElement>(null)
  const stick = useRef(true) // at the bottom: images that load late keep it there (they grow the list after the scroll)
  const mic = useRef<Recognizer | null>(null)
  const [hearing, setHearing] = useState<'' | 'on' | 'typing'>('') // recording, then Whisper writing it out

  const load = () =>
    fetch(`/api/gchat/messages?space=${encodeURIComponent(space)}`)
      .then((r) =>
        r.json().then((j) =>
          r.ok
            ? (setMsgs(j.messages), setError(''))
            : setError(j.error ?? (readLang() === 'vi' ? 'Không tải được tin nhắn.' : 'Could not load the messages.')),
        ),
      )
      .catch(() => setError(readLang() === 'vi' ? 'Không kết nối được máy chủ.' : 'Could not reach the server.'))

  useEffect(() => {
    load()
    const id = setInterval(load, 10_000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one space per Thread (it is keyed by space)
  }, [])
  const count = msgs?.length ?? 0
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' }) // braces: Chrome's scrollIntoView now returns a Promise, which an effect must not
  }, [count])

  const send = async () => {
    const text = draft.trim()
    if ((!text && !tray.length) || sending || uploading) return
    setSending(true)
    try {
      const r = await fetch('/api/gchat/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ space, text, requestId: request.current, uploads: tray.map((m) => ({ id: m.id, name: m.name })) }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) {
        setNote(j.error ?? (readLang() === 'vi' ? 'Không gửi được. Thử lại nhé.' : 'Could not send it. Try again.'))
        return
      }
      request.current = crypto.randomUUID()
      setDraft('')
      setTray([])
      setNote('')
      load()
      onSent?.()
    } catch {
      setNote(readLang() === 'vi' ? 'Không kết nối được máy chủ. Thử lại nhé.' : 'Could not reach the server. Try again.')
    } finally {
      setSending(false)
    }
  }

  // Press to talk, press again to stop: the words join the draft, nothing is sent.
  const talk = () => {
    if (mic.current) return mic.current.stop()
    setNote('')
    setHearing('on')
    mic.current = new Recognizer({
      onInterim: (t) => t && setHearing('typing'),
      onFinal: (text) => {
        mic.current = null
        setHearing('')
        if (text) setDraft((d) => (d.trim() ? `${d.trimEnd()} ${text}` : text))
        box.current?.focus()
      },
      onError: (m) => {
        mic.current = null
        setHearing('')
        const vi = readLang() === 'vi'
        setNote(
          m === 'not-allowed'
            ? vi
              ? 'Micro đang bị chặn. Hãy cấp quyền trong Chrome rồi thử lại.'
              : 'Microphone blocked. Allow it in Chrome and try again.'
            : vi
              ? `Không nghe rõ: ${m}`
              : `Could not hear that: ${m}`,
        )
      },
    })
    void mic.current.start()
  }
  useEffect(() => () => mic.current?.stop(), [])

  // A draft handed in from outside (the orbit's Claude chat) replaces the box, ready for Send: set while rendering, the
  // way React suggests for state that follows a prop, then focused.
  const [filled, setFilled] = useState(fill)
  if (fill !== filled) {
    setFilled(fill)
    if (fill) setDraft(fill.text)
  }
  useEffect(() => {
    if (fill) box.current?.focus()
  }, [fill])

  // One tap, one reaction as him; the list shows Google's count once it comes back.
  const react = async (m: Msg, emoji: string) => {
    const r = await fetch('/api/gchat/react', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: m.name, emoji }),
    }).catch(() => null)
    if (!r?.ok)
      setNote(
        (await r?.json().catch(() => null))?.error ??
          (readLang() === 'vi' ? 'Không thả biểu cảm được. Thử lại nhé.' : 'Could not add that reaction. Try again.'),
      )
    else load()
  }

  // Google Chat's "Send a Meet link": a new meeting's link goes into the reply box; Send posts it like any text.
  const meet = async () => {
    setNote('')
    const r = await fetch('/api/meet/link', { method: 'POST' }).catch(() => null)
    const j = await r?.json().catch(() => ({}))
    const vi = readLang() === 'vi'
    if (r?.status === 409 && j.connect) {
      window.open(j.connect, '_blank', 'noopener')
      setNote(
        vi
          ? 'Hãy cấp quyền Google Meet ở tab vừa mở (một lần thôi), rồi bấm lại nút Meet.'
          : 'Allow Google Meet in the tab that opened (once), then press the Meet button again.',
      )
    } else if (!r?.ok || !j.link) setNote(j?.error ?? (vi ? 'Không tạo được link Meet. Thử lại nhé.' : 'Could not make a Meet link. Try again.'))
    else {
      setDraft((d) => (d.trim() ? `${d.trimEnd()}\n${j.link}` : vi ? `Tham gia Google Meet cùng tôi: ${j.link}` : `Join me on Google Meet: ${j.link}`))
      box.current?.focus()
    }
  }

  return (
    // Files dropped anywhere on the thread join the reply's tray (AnhTuan, 2026-10-16: "I drop it here").
    <section
      aria-label={label || t('Messages', 'Tin nhắn')}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDropping(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDropping(false)}
      onDrop={(e) => {
        setDropping(false)
        if (!e.dataTransfer.files.length) return
        e.preventDefault()
        upload([...e.dataTransfer.files])
      }}
    >
      <header className="flex items-center gap-2 border-b border-secondary px-4 py-3 md:px-6">
        <button
          type="button"
          aria-label={backLabel ?? t('All spaces', 'Tất cả phòng')}
          onClick={onBack}
          className="flex size-8 items-center justify-center rounded-md text-secondary hover:bg-primary_hover lg:hidden"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
        </button>
        <h2 className="min-w-0 truncate text-md font-semibold text-primary">{label || 'Google Chat'}</h2>
        {/* Just the icon, beside the name (AnhTuan's Loom, 2026-10-23: "I don't want the button, just this icon"). */}
        {uri && (
          <a
            href={uri}
            target="_blank"
            rel="noreferrer"
            aria-label={t('Open in Google Chat', 'Mở trong Google Chat')}
            title={t('Open in Google Chat', 'Mở trong Google Chat')}
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-tertiary outline-focus-ring hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
          >
            <LinkExternal01 aria-hidden="true" className="size-4" />
          </a>
        )}
      </header>
      <div
        onScroll={(e) => {
          const d = e.currentTarget
          stick.current = d.scrollHeight - d.scrollTop - d.clientHeight < 80
        }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6"
      >
        {/* One centered column, like Google Chat, not edge to edge (AnhTuan, 2026-10-16). */}
        <div className="mx-auto w-full max-w-180">
          {error && <p className="text-sm text-error-primary">{error}</p>}
          {!msgs && !error && <p className="text-sm text-tertiary">{t('Loading…', 'Đang tải…')}</p>}
          {msgs?.length === 0 && <p className="text-sm text-tertiary">{t('No messages yet.', 'Chưa có tin nhắn nào.')}</p>}
          <ul>
            {msgs?.map((m, i) => {
              // A run of messages from one person shows their name and photo once, like Google Chat.
              const first = i === 0 || msgs[i - 1].sender.name !== m.sender.name || msgs[i - 1].sender.me !== m.sender.me
              const files = m.attachments.map((a) =>
                a.media && a.type.startsWith('image/') ? (
                  <a key={a.index} href={media(m, a.index)} target="_blank" rel="noreferrer" className="mt-1 block w-fit">
                    <img
                      src={media(m, a.index)}
                      alt={a.name}
                      onLoad={() => stick.current && end.current?.scrollIntoView({ block: 'end' })}
                      className="max-h-64 max-w-full rounded-lg ring-1 ring-primary"
                    />
                  </a>
                ) : (
                  <a
                    key={a.index}
                    href={a.media ? media(m, a.index) : (uri ?? 'https://chat.google.com')}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 flex w-fit max-w-full items-center gap-2 rounded-lg bg-primary_hover px-3 py-2 text-sm text-secondary hover:text-primary"
                  >
                    <File04 aria-hidden="true" className="size-4 shrink-0" />
                    <span className="truncate">{a.name}</span>
                  </a>
                ),
              )
              const bubble = 'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm break-words whitespace-pre-wrap'
              // Its reactions, and over it on hover or keyboard focus the emoji he can add, like Google Chat's own bar.
              const reactions = (
                <>
                  {m.reactions.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {m.reactions.map((r) => (
                        <span key={r.emoji} className="rounded-full bg-primary_hover px-2 py-0.5 text-xs text-secondary">
                          {r.emoji} {r.count}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="pointer-events-none absolute -top-4 right-0 z-10 flex gap-0.5 rounded-lg bg-primary p-0.5 opacity-0 shadow-lg ring-1 ring-secondary transition-opacity duration-100 group-hover/msg:pointer-events-auto group-hover/msg:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100">
                    {EMOJI.map((e) => (
                      <button
                        key={e}
                        type="button"
                        aria-label={t(`React with ${e}`, `Thả ${e}`)}
                        title={t(`React with ${e}`, `Thả ${e}`)}
                        onClick={() => react(m, e)}
                        className="flex size-7 cursor-pointer items-center justify-center rounded-md text-sm outline-focus-ring hover:bg-primary_hover focus-visible:outline-2"
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                </>
              )
              // His own messages on the right in blue, everyone else's on the left (AnhTuan, 2026-10-16).
              return m.sender.me ? (
                <li key={m.name} className={cx('group/msg relative flex flex-col items-end', first ? 'mt-4' : 'mt-1')}>
                  {first && <p className="mb-1 text-xs text-quaternary">{time(m.time, lang)}</p>}
                  {m.text && <p className={cx(bubble, 'rounded-br-md bg-mine text-mine-ink')}>{m.text}</p>}
                  {files}
                  {reactions}
                </li>
              ) : (
                <li key={m.name} className={cx('group/msg relative flex gap-3', first ? 'mt-4' : 'mt-1')}>
                  {!first ? (
                    <span aria-hidden="true" className="w-8 shrink-0" />
                  ) : m.sender.avatar ? (
                    <img src={m.sender.avatar} alt="" referrerPolicy="no-referrer" className="size-8 shrink-0 rounded-full" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tertiary text-xs font-semibold text-secondary"
                    >
                      {m.sender.name.slice(0, 1)}
                    </span>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col items-start">
                    {first && (
                      <p className="mb-1 text-xs">
                        <span className="font-semibold text-secondary">{m.sender.name}</span>
                        <span className="ml-2 text-quaternary">{time(m.time, lang)}</span>
                      </p>
                    )}
                    {m.text && <p className={cx(bubble, 'rounded-bl-md bg-primary_hover text-primary')}>{m.text}</p>}
                    {files}
                    {reactions}
                  </div>
                </li>
              )
            })}
          </ul>
          <div ref={end} />
        </div>
      </div>
      <form
        className="border-t border-secondary px-4 py-3 md:px-6"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <div className="mx-auto w-full max-w-180">
          {note && (
            <p aria-live="polite" className="mb-2 text-sm text-error-primary">
              {note}
            </p>
          )}
          <Tray tray={tray} uploading={uploading} onRemove={(id) => setTray((t) => t.filter((m) => m.id !== id))} />
          <div
            className={cx(
              'flex items-end gap-1 rounded-2xl bg-primary_hover p-2 focus-within:ring-2 focus-within:ring-brand',
              dropping && 'ring-2 ring-brand',
            )}
          >
            <button type="button" aria-label={t('Attach a file', 'Đính kèm tệp')} title={t('Attach a file', 'Đính kèm tệp')} onClick={() => pick.current?.click()} className={tool}>
              <Paperclip aria-hidden="true" className="size-4" />
            </button>
            <input
              ref={pick}
              type="file"
              accept={accept}
              multiple
              hidden
              onChange={(e) => {
                upload([...(e.target.files ?? [])])
                e.target.value = '' // the same file can be picked again
              }}
            />
            <textarea
              ref={box}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onPaste={(e) => {
                const files = [...e.clipboardData.files] // a copied screenshot, for one
                if (!files.length) return
                e.preventDefault()
                upload(files)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  send()
                }
              }}
              rows={2}
              aria-label={t(`Message ${label || 'this space'}`, `Nhắn tới ${label || 'phòng này'}`)}
              placeholder={t(
                `Message ${label || 'this space'}. Enter sends, Shift+Enter for a new line.`,
                `Nhắn tới ${label || 'phòng này'}. Enter để gửi, Shift+Enter để xuống dòng.`,
              )}
              className="max-h-40 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-primary outline-hidden placeholder:text-tertiary"
            />
            <button
              type="button"
              aria-label={
                hearing === 'on'
                  ? t('Stop and type what I said', 'Dừng và chép thành chữ')
                  : hearing
                    ? t('Writing it out', 'Đang chép thành chữ')
                    : t('Say it', 'Nói')
              }
              title={
                hearing === 'on'
                  ? t('Stop and type what I said', 'Dừng và chép thành chữ')
                  : hearing
                    ? t('Writing it out…', 'Đang chép thành chữ…')
                    : t('Say it: press, talk, press again', 'Nói: bấm, nói, rồi bấm lại')
              }
              aria-pressed={hearing === 'on'}
              disabled={hearing === 'typing'}
              onClick={talk}
              className={cx(
                tool,
                hearing === 'on' && 'bg-error-solid text-white hover:bg-error-solid_hover hover:text-white',
                'disabled:opacity-40',
              )}
            >
              {hearing === 'on' ? (
                <StopCircle aria-hidden="true" className="size-4" />
              ) : (
                <Microphone01 aria-hidden="true" className="size-4" />
              )}
            </button>
            <button type="button" aria-label={t('Add a Google Meet link', 'Thêm link Google Meet')} title={t('Add a Google Meet link', 'Thêm link Google Meet')} onClick={meet} className={tool}>
              <VideoRecorder aria-hidden="true" className="size-4" />
            </button>
            <button
              type="submit"
              disabled={(!draft.trim() && !tray.length) || sending || uploading > 0}
              aria-label={t('Send', 'Gửi')}
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-fg-brand-primary text-white outline-focus-ring hover:bg-brand-700 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send01 aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      </form>
    </section>
  )
}
