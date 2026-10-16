'use client'

/* eslint-disable @next/next/no-img-element -- avatars come from Google and images from /api/gchat/attachment behind the
   guard; next/image would fetch both again through its optimizer */
import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, File04, LinkExternal01, MessageChatCircle, SearchLg, Send01, User01, Users01 } from '@untitledui/icons'
import { cx } from '@/lib/cx'
import { ago } from '@/lib/use-library'

type Space = { name: string; kind: 'space' | 'dm' | 'group'; label: string; uri: string | null; last: string }
type Msg = {
  name: string
  sender: { name: string; avatar: string | null; me: boolean }
  text: string
  time: string
  attachments: { index: number; name: string; type: string; media: boolean }[]
}

const ICON = { space: MessageChatCircle, dm: User01, group: Users01 }
const time = (iso: string) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const media = (m: Msg, i: number) => `/api/gchat/attachment?message=${encodeURIComponent(m.name)}&index=${i}`

/**
 * Google Chat inside the screen (2026-10-16: Google Chat refuses to be framed, X-Frame-Options SAMEORIGIN, so this is
 * the screen's own view over the Chat API with the sign-in it already has). Spaces and DMs on the left, the chosen one's
 * latest messages on the right, and a reply box: what AnhTuan types goes out as him when he presses Send or Enter
 * (app/api/gchat/send). The brain cannot use it.
 */
export default function ChatPage() {
  return (
    <Suspense fallback={null}>
      <ChatView />
    </Suspense>
  )
}

function ChatView() {
  const router = useRouter()
  const current = useSearchParams().get('space')
  const [spaces, setSpaces] = useState<Space[] | null>(null)
  const [error, setError] = useState('')
  const [find, setFind] = useState('')

  // The list, and again each minute: a new message moves its space to the top.
  useEffect(() => {
    const load = () =>
      fetch('/api/gchat/spaces')
        .then((r) => r.json().then((j) => (r.ok ? (setSpaces(j.spaces), setError('')) : setError(j.error ?? 'Could not load Google Chat.'))))
        .catch(() => setError('Could not reach the server.'))
    load()
    const id = setInterval(load, 60_000)
    return () => clearInterval(id)
  }, [])

  const shown = (spaces ?? []).filter((s) => s.label.toLowerCase().includes(find.trim().toLowerCase()))
  const open = spaces?.find((s) => s.name === current) ?? null
  const choose = (name: string | null) => router.replace(name ? `/gchat?space=${encodeURIComponent(name)}` : '/gchat')

  return (
    <main className="flex min-h-0 min-w-0 flex-1">
      <nav
        aria-label="Chat spaces"
        className={cx('flex w-full min-w-0 flex-col border-secondary lg:w-80 lg:shrink-0 lg:border-r', current && 'hidden lg:flex')}
      >
        <header className="flex items-center gap-2 px-4 pt-6 pb-3">
          <h1 className="text-lg font-semibold text-primary">Google Chat</h1>
        </header>
        <label className="mx-3 mb-2 flex h-9 items-center gap-2 rounded-lg bg-primary_hover px-3 focus-within:ring-2 focus-within:ring-brand">
          <SearchLg aria-hidden="true" className="size-4 shrink-0 text-tertiary" />
          <input
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder="Find a space or person"
            aria-label="Find a space or person"
            className="min-w-0 flex-1 bg-transparent text-sm text-primary outline-hidden placeholder:text-tertiary"
          />
        </label>
        {error && <p className="px-4 py-2 text-sm text-error-primary">{error}</p>}
        {!spaces && !error && <p className="px-4 py-2 text-sm text-tertiary">Loading…</p>}
        <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {shown.map((s) => {
            const Icon = ICON[s.kind]
            return (
              <li key={s.name}>
                <button
                  type="button"
                  aria-current={s.name === current ? 'page' : undefined}
                  onClick={() => choose(s.name)}
                  className={cx(
                    'flex h-10 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left outline-focus-ring hover:bg-primary_hover focus-visible:outline-2',
                    s.name === current && 'bg-secondary hover:bg-secondary_hover',
                  )}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-secondary" />
                  <span className="min-w-0 flex-1 truncate text-sm text-secondary">{s.label}</span>
                  {s.last && <span className="shrink-0 text-xs text-quaternary">{ago(s.last)}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
      {current ? (
        <Thread key={current} space={current} label={open?.label ?? ''} uri={open?.uri ?? null} onBack={() => choose(null)} />
      ) : (
        <p className="hidden flex-1 items-center justify-center text-sm text-tertiary lg:flex">Pick a space or a person on the left.</p>
      )}
    </main>
  )
}

/** One space: its latest messages (checked again every 10 seconds) and the reply box. */
function Thread({ space, label, uri, onBack }: { space: string; label: string; uri: string | null; onBack: () => void }) {
  const [msgs, setMsgs] = useState<Msg[] | null>(null)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const request = useRef(crypto.randomUUID()) // kept until a send works, so a retry cannot post twice
  const end = useRef<HTMLDivElement>(null)

  const load = () =>
    fetch(`/api/gchat/messages?space=${encodeURIComponent(space)}`)
      .then((r) => r.json().then((j) => (r.ok ? (setMsgs(j.messages), setError('')) : setError(j.error ?? 'Could not load the messages.'))))
      .catch(() => setError('Could not reach the server.'))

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
    if (!text || sending) return
    setSending(true)
    try {
      const r = await fetch('/api/gchat/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ space, text, requestId: request.current }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) {
        setError(j.error ?? 'Could not send it. Try again.')
        return
      }
      request.current = crypto.randomUUID()
      setDraft('')
      setError('')
      load()
    } catch {
      setError('Could not reach the server. Try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section aria-label={label || 'Messages'} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b border-secondary px-4 py-3 md:px-6">
        <button
          type="button"
          aria-label="All spaces"
          onClick={onBack}
          className="flex size-8 items-center justify-center rounded-md text-secondary hover:bg-primary_hover lg:hidden"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
        </button>
        <h2 className="min-w-0 flex-1 truncate text-md font-semibold text-primary">{label || 'Google Chat'}</h2>
        {uri && (
          <a
            href={uri}
            target="_blank"
            rel="noreferrer"
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
          >
            <LinkExternal01 aria-hidden="true" className="size-4" />
            Open in Google Chat
          </a>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6">
        {!msgs && !error && <p className="text-sm text-tertiary">Loading…</p>}
        {msgs?.length === 0 && <p className="text-sm text-tertiary">No messages yet.</p>}
        <ul className="flex flex-col gap-4">
          {msgs?.map((m) => (
            <li key={m.name} className="flex gap-3">
              {m.sender.avatar ? (
                <img src={m.sender.avatar} alt="" referrerPolicy="no-referrer" className="size-8 shrink-0 rounded-full" />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tertiary text-xs font-semibold text-secondary"
                >
                  {m.sender.name.slice(0, 1)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-semibold text-primary">{m.sender.me ? 'You' : m.sender.name}</span>
                  <span className="ml-2 text-xs text-quaternary">{time(m.time)}</span>
                </p>
                {m.text && <p className="mt-0.5 text-sm break-words whitespace-pre-wrap text-secondary">{m.text}</p>}
                {m.attachments.map((a) =>
                  a.media && a.type.startsWith('image/') ? (
                    <a key={a.index} href={media(m, a.index)} target="_blank" rel="noreferrer" className="mt-2 block w-fit">
                      <img src={media(m, a.index)} alt={a.name} className="max-h-64 max-w-full rounded-lg ring-1 ring-primary" />
                    </a>
                  ) : (
                    <a
                      key={a.index}
                      href={a.media ? media(m, a.index) : (uri ?? 'https://chat.google.com')}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 flex w-fit max-w-full items-center gap-2 rounded-lg bg-primary_hover px-3 py-2 text-sm text-secondary hover:text-primary"
                    >
                      <File04 aria-hidden="true" className="size-4 shrink-0" />
                      <span className="truncate">{a.name}</span>
                    </a>
                  ),
                )}
              </div>
            </li>
          ))}
        </ul>
        <div ref={end} />
      </div>
      <form
        className="border-t border-secondary px-4 py-3 md:px-6"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        {error && <p className="mb-2 text-sm text-error-primary">{error}</p>}
        <div className="flex items-end gap-2 rounded-xl bg-primary_hover p-2 focus-within:ring-2 focus-within:ring-brand">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                send()
              }
            }}
            rows={2}
            aria-label={`Message ${label || 'this space'}`}
            placeholder={`Message ${label || 'this space'}. Enter sends, Shift+Enter for a new line.`}
            className="max-h-40 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-primary outline-hidden placeholder:text-tertiary"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send"
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-brand-solid text-white outline-focus-ring hover:bg-brand-solid_hover focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send01 aria-hidden="true" className="size-4" />
          </button>
        </div>
      </form>
    </section>
  )
}
