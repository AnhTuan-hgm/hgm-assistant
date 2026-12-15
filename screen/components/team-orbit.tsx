'use client'

/* eslint-disable @next/next/no-img-element -- people's photos come from Google; next/image would fetch them again through
   its optimizer */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { PauseCircle, PlayCircle, Stars02 } from '@untitledui/icons'
import { Thread } from '@/components/gchat-thread'
import { cx } from '@/lib/cx'
import { ORBIT_FRAME, inTab, toRow, type ToRow, type ToTab } from '@/lib/frame'
import { agoText, readLang, useT } from '@/lib/i18n'
import { announce, send, type ChatItem, type Group } from '@/lib/use-library'

/** lib/orbit.mjs person(). */
export type Person = {
  space: string
  name: string
  avatar: string | null
  uri: string | null
  last: string
  waiting: { text: string; time: string }[]
  recent: boolean
}
type Orbit = { me: { name: string; avatar: string | null } | null; people: Person[] }

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name

export function Face({ src, name, className }: { src: string | null; name: string; className: string }) {
  return src ? (
    <img src={src} alt="" referrerPolicy="no-referrer" className={cx('rounded-full object-cover', className)} />
  ) : (
    <span
      aria-hidden="true"
      className={cx('flex items-center justify-center rounded-full bg-tertiary font-semibold text-secondary', className)}
    >
      {firstName(name).slice(0, 1).toUpperCase()}
    </span>
  )
}

/** A person's Claude chat: the TEAM chat named after them ("Dustin" for Dustin Baker), if there is one. */
const chatFor = (p: Person, chats: ChatItem[]) =>
  chats.find((c) => firstName(c.title).toLowerCase() === firstName(p.name).toLowerCase()) ?? null

/**
 * Ask Claude about one person: in their chat, else a new chat that joins the group. The conversation page sends `ask`
 * once its session is open.
 */
function askUrl(p: Person, group: Group, chat: ChatItem | null) {
  const ask = `Read my Google Chat direct message with ${p.name} (${p.space}). What is ${firstName(p.name)} asking me for, and what should I do next? If a reply would help, draft it for me to send.`
  return `/?${chat ? `chat=${chat.id}` : `group=${group.id}`}&ask=${encodeURIComponent(ask)}`
}

const askButton =
  'flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-brand-solid px-3 py-1.5 text-sm font-semibold text-primary_on-brand outline-focus-ring hover:bg-brand-solid_hover focus-visible:outline-2'

// Tailwind's lg: a wide screen has room for the Claude chat under the orbit; a phone opens it as its own page.
const WIDE = '(min-width: 64rem)'
const onWide = (done: () => void) => {
  const m = window.matchMedia(WIDE)
  m.addEventListener('change', done)
  return () => m.removeEventListener('change', done)
}
export const useWide = () =>
  useSyncExternalStore(
    onWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  )

/**
 * AnhTuan in the middle and the people he has DMs with around him. Whoever is waiting on an answer gets a red ring and
 * a count; whoever wrote in the last 15 minutes is bigger. Opening a person marks what they sent as seen. On a wide
 * screen their Google Chat sits under the orbit and their Claude chat on the right (AnhTuan's Looms, 2026-10-23: "I want
 * to know more about what it is on this side"); a phone shows the Google Chat with Ask Claude as its own page. His own
 * photo brings back the list of everyone waiting.
 */
export function TeamOrbit({ group, chats }: { group: Group; chats: ChatItem[] }) {
  const { lang, t } = useT()
  const [orbit, setOrbit] = useState<Orbit | null>(null)
  const [error, setError] = useState('')
  const [pick, setPick] = useState<string | null>(null)
  // What the Claude frame shows: set when a person is picked or Ask Claude is pressed, never from a later render, so a
  // chats refresh cannot reload it. `fresh` is a new chat, named after the person once its first reply is saved.
  const [frame, setFrame] = useState({ src: null as string | null, n: 0, fresh: false })
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [fill, setFill] = useState<{ text: string; n: number } | null>(null) // Claude's draft, into the reply box
  const [busy, setBusy] = useState(false) // Claude in the frame is answering (AnhTuan's Loom: "show something, you working")
  // The frame's voice, for Play/Pause beside the panel's title (AnhTuan's Loom: "the play and pause button right here").
  const [voice, setVoice] = useState({ status: 'idle', paused: false, canPlay: false })
  const wide = useWide()

  // Again each minute, like the Chat view's list, and at once after he opens someone or replies.
  // The server's last read first (instant), then a fresh one; the minute's check and his reply read fresh.
  const load = useCallback(
    (fresh = false) =>
      fetch(`/api/gchat/team${fresh ? '?fresh=1' : ''}`)
        .then((r) =>
          r.json().then((j) =>
            r.ok
              ? (setOrbit(j), setError(''))
              : setError(j.error ?? (readLang() === 'vi' ? 'Không tải được Google Chat.' : 'Could not load Google Chat.')),
          ),
        )
        .catch(() => setError(readLang() === 'vi' ? 'Không kết nối được máy chủ.' : 'Could not reach the server.')),
    [],
  )
  useEffect(() => {
    load().then(() => load(true))
    const id = setInterval(() => load(true), 60_000)
    return () => clearInterval(id)
  }, [load])

  const people = orbit?.people ?? []
  const waiting = people.filter((p) => p.waiting.length).sort((a, b) => b.last.localeCompare(a.last))
  const open = people.find((p) => p.space === pick) ?? null

  const choose = (p: Person) => {
    const chat = chatFor(p, chats)
    setPick(p.space)
    setFill(null)
    setBusy(false)
    setVoice({ status: 'idle', paused: false, canPlay: false })
    setFrame((f) => ({ src: chat ? `/?chat=${chat.id}` : null, n: f.n + 1, fresh: false }))
    const seen = p.waiting.at(-1)?.time
    if (!seen) return
    // Read: the count goes now, and the server remembers it for the next load.
    setOrbit((o) => o && { ...o, people: o.people.map((x) => (x.space === p.space ? { ...x, waiting: [] } : x)) })
    send('/api/gchat/team', 'POST', { space: p.space, time: seen })
      .catch(() => {})
      .finally(load)
  }
  const ask = (p: Person) => {
    const chat = chatFor(p, chats)
    setBusy(false)
    setFrame((f) => ({ src: askUrl(p, group, chat), n: f.n + 1, fresh: !chat }))
  }

  // The chat page in the frame talks to its parent as if it were the tab row (lib/frame.ts). Its first saved reply names
  // a new chat after the person, so the next pick finds it; a link it opens goes on to the real row, or here.
  useEffect(() => {
    const listen = (e: MessageEvent<ToRow>) => {
      if (e.origin !== window.location.origin || !frameRef.current || e.source !== frameRef.current.contentWindow) return
      const m = e.data
      if (m?.type === 'hgm-reply' && frame.fresh && open) {
        setFrame((f) => ({ ...f, fresh: false }))
        send('/api/chats', 'PATCH', { id: m.chat, title: firstName(open.name) })
          .catch(() => {})
          .finally(announce)
      } else if (m?.type === 'hgm-voice') {
        setVoice({ status: m.status, paused: m.paused, canPlay: m.canPlay })
      } else if (m?.type === 'hgm-busy') {
        setBusy(m.busy)
      } else if (m?.type === 'hgm-draft' && m.space === open?.space) {
        // Claude drafted a message to this person: it goes in their reply box, unsent, as if he had typed it.
        setFill((f) => ({ text: m.text, n: (f?.n ?? 0) + 1 }))
      } else if (m?.type === 'hgm-open' || m?.type === 'hgm-home') {
        if (inTab()) toRow(m)
        else window.location.href = m.url
      }
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [frame.fresh, open])

  const thread = open && (
    <Thread
      key={open.space}
      space={open.space}
      label={open.name}
      uri={open.uri}
      backLabel={t('Team', 'Nhóm')}
      onBack={() => setPick(null)}
      onSent={() => load(true)}
      fill={fill}
    />
  )

  return (
    // A phone shows the orbit with the waiting list under it, or one person's Google Chat; a wide screen shows the orbit
    // over the Google Chat on the left and Claude on the right.
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <section
        aria-label={t('Team', 'Nhóm')}
        className={cx(
          'shrink-0 px-4 pb-6 md:px-10 lg:min-h-0 lg:min-w-0 lg:flex-1 lg:pb-10',
          open ? 'hidden lg:flex lg:flex-col lg:overflow-hidden' : 'lg:overflow-y-auto',
        )}
      >
        {error && <p className="text-sm text-error-primary">{error}</p>}
        {!orbit && !error && <p className="text-sm text-tertiary">{t('Loading…', 'Đang tải…')}</p>}
        {orbit && (
          <div
            className={cx(
              'relative mx-auto aspect-square w-full shrink-0 transition-[max-width] duration-300',
              open ? 'max-w-90' : 'max-w-140',
            )}
          >
            <button
              type="button"
              onClick={() => setPick(null)}
              aria-label={t('You: everyone waiting on you', 'Anh: những người đang chờ anh trả lời')}
              className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center gap-2 rounded-xl p-1 outline-focus-ring focus-visible:outline-2"
            >
              <Face
                src={orbit.me?.avatar ?? null}
                name={orbit.me?.name ?? 'Me'}
                className={cx('text-2xl ring-4', open ? 'size-16' : 'size-20 sm:size-24', pick ? 'ring-transparent' : 'ring-brand')}
              />
              <span className="text-sm font-semibold text-primary">{t('You', 'Anh')}</span>
            </button>
            {people.map((p, i) => {
              const angle = (i / people.length) * 2 * Math.PI - Math.PI / 2
              const n = p.waiting.length
              return (
                <button
                  key={p.space}
                  type="button"
                  onClick={() => choose(p)}
                  aria-pressed={pick === p.space}
                  aria-label={`${p.name}${n ? (lang === 'vi' ? `, ${n} tin đang chờ anh` : `, ${n} waiting on you`) : ''}`}
                  title={p.name}
                  style={{ left: `${50 + 40 * Math.cos(angle)}%`, top: `${50 + 40 * Math.sin(angle)}%` }}
                  className="absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center gap-1.5 rounded-xl p-1 outline-focus-ring focus-visible:outline-2"
                >
                  <span className="relative">
                    <Face
                      src={p.avatar}
                      name={p.name}
                      className={cx(
                        'text-lg ring-3 transition-all duration-200 ease-out',
                        // 12 around a phone-wide circle, or the small orbit above a Claude chat
                        p.recent ? cx('size-16', !open && 'sm:size-20') : cx('size-11', !open && 'sm:size-14'),
                        pick === p.space ? 'ring-brand' : n ? 'ring-error' : 'ring-transparent',
                      )}
                    />
                    {n > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-error-solid px-1 text-xs font-semibold text-white"
                      >
                        {n}
                      </span>
                    )}
                  </span>
                  <span className="max-w-24 truncate text-xs font-medium text-secondary">{firstName(p.name)}</span>
                </button>
              )
            })}
          </div>
        )}
        {open && wide && <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl ring-1 ring-secondary">{thread}</div>}
      </section>
      <aside
        aria-label={open ? (wide ? t(`Claude about ${open.name}`, `Claude về ${open.name}`) : open.name) : t('Waiting on you', 'Đang chờ anh')}
        className={cx(
          'w-full min-w-0 flex-col border-secondary lg:flex lg:min-h-0 lg:shrink-0 lg:border-l',
          open ? 'flex min-h-0 flex-1 lg:w-1/2' : 'flex border-t lg:w-110 lg:border-t-0',
        )}
      >
        {open ? (
          <>
            <div className="flex items-center gap-3 border-b border-secondary px-4 py-3 md:px-6">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <p className="min-w-0 truncate text-md font-semibold text-primary">
                  {wide ? `Claude · ${firstName(open.name)}` : open.name}
                </p>
                {wide && (
                  <button
                    type="button"
                    disabled={voice.status !== 'speaking' && (voice.status !== 'idle' || !voice.canPlay)}
                    onClick={() =>
                      frameRef.current?.contentWindow?.postMessage({ type: 'hgm-play' } satisfies ToTab, window.location.origin)
                    }
                    className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-secondary"
                  >
                    {voice.status === 'speaking' && !voice.paused ? (
                      <PauseCircle aria-hidden="true" className="size-5" />
                    ) : (
                      <PlayCircle aria-hidden="true" className="size-5" />
                    )}
                    {voice.status === 'speaking' && !voice.paused ? t('Pause', 'Tạm dừng') : t('Play', 'Phát')}
                  </button>
                )}
              </div>
              {wide && busy && (
                <span role="status" className="flex shrink-0 items-center gap-2 text-sm text-tertiary">
                  <span aria-hidden="true" className="size-2 rounded-full bg-busy motion-safe:animate-pulse" />
                  {t('Thinking…', 'Đang nghĩ…')}
                </span>
              )}
              {wide ? (
                <button type="button" onClick={() => ask(open)} className={askButton}>
                  <Stars02 aria-hidden="true" className="size-4" />
                  {t('Ask Claude', 'Hỏi Claude')}
                </button>
              ) : (
                <a href={askUrl(open, group, chatFor(open, chats))} className={askButton}>
                  <Stars02 aria-hidden="true" className="size-4" />
                  {t('Ask Claude', 'Hỏi Claude')}
                </a>
              )}
            </div>
            {!wide ? (
              thread
            ) : frame.src ? (
              <iframe
                key={frame.n}
                ref={frameRef}
                name={ORBIT_FRAME}
                src={frame.src}
                title={t(`Claude chat about ${open.name}`, `Đoạn chat Claude về ${open.name}`)}
                className="min-h-0 w-full flex-1 bg-primary"
              />
            ) : (
              <p className="m-auto max-w-72 px-4 text-center text-sm text-tertiary">
                {t(
                  `No Claude chat with ${firstName(open.name)} yet. Ask Claude starts one here, in this group.`,
                  `Chưa có đoạn chat Claude nào với ${firstName(open.name)}. Nhấn Hỏi Claude để mở ngay trong nhóm này.`,
                )}
              </p>
            )}
          </>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6">
            <h2 className="text-md font-semibold text-primary">{t('Waiting on you', 'Đang chờ anh')}</h2>
            {orbit && !waiting.length && <p className="mt-2 text-sm text-tertiary">{t('Nobody is waiting on you right now.', 'Hiện không có ai đang chờ anh trả lời.')}</p>}
            <ul className="mt-3 flex flex-col gap-1">
              {waiting.map((p) => (
                <li key={p.space}>
                  <button
                    type="button"
                    onClick={() => choose(p)}
                    className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-2 py-2.5 text-left outline-focus-ring hover:bg-primary_hover focus-visible:outline-2"
                  >
                    <Face src={p.avatar} name={p.name} className="size-9 shrink-0 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{p.name}</span>
                        <span className="shrink-0 text-xs text-tertiary">{agoText(p.last, lang)}</span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-sm text-secondary">{p.waiting.at(-1)?.text}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  )
}
