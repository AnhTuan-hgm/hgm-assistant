'use client'

/* eslint-disable @next/next/no-img-element -- people's photos come from Google; next/image would fetch them again through
   its optimizer */
import { useEffect, useState } from 'react'
import { Stars02 } from '@untitledui/icons'
import { Thread } from '@/components/gchat-thread'
import { cx } from '@/lib/cx'
import { ago, type ChatItem, type Group } from '@/lib/use-library'

/** lib/orbit.mjs person(). */
type Person = { space: string; name: string; avatar: string | null; uri: string | null; last: string; waiting: string[]; recent: boolean }
type Orbit = { me: { name: string; avatar: string | null } | null; people: Person[] }

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name
/** The TEAM group gets the orbit (AnhTuan's Loom, 2026-10-23); every other group keeps its chat list. */
export const isTeam = (label: string) => /\bteam\b/i.test(label.replace(/_/g, ' '))

function Face({ src, name, className }: { src: string | null; name: string; className: string }) {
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

/**
 * Ask Claude about one person: in the TEAM chat named after them when there is one (a chat "Dustin" for Dustin Baker),
 * else a new chat that joins the group. The conversation page sends `ask` once its session is open.
 */
function askUrl(p: Person, group: Group, chats: ChatItem[]) {
  const first = firstName(p.name)
  const ask = `Read my Google Chat direct message with ${p.name} (${p.space}). What is ${first} asking me for, and what should I do next? If a reply would help, draft it for me to send.`
  const chat = chats.find((c) => firstName(c.title).toLowerCase() === first.toLowerCase())
  return `/?${chat ? `chat=${chat.id}` : `group=${group.id}`}&ask=${encodeURIComponent(ask)}`
}

/**
 * AnhTuan in the middle and the people he has DMs with around him. Whoever is waiting on an answer gets a red ring and
 * a count; whoever wrote in the last 15 minutes is bigger. A person opens their chat on the right with Ask Claude; his
 * own photo brings back the list of everyone waiting.
 */
export function TeamOrbit({ group, chats }: { group: Group; chats: ChatItem[] }) {
  const [orbit, setOrbit] = useState<Orbit | null>(null)
  const [error, setError] = useState('')
  const [pick, setPick] = useState<string | null>(null)

  // Again each minute, like the Chat view's list.
  useEffect(() => {
    const load = () =>
      fetch('/api/gchat/team')
        .then((r) => r.json().then((j) => (r.ok ? (setOrbit(j), setError('')) : setError(j.error ?? 'Could not load Google Chat.'))))
        .catch(() => setError('Could not reach the server.'))
    load()
    const id = setInterval(load, 60_000)
    return () => clearInterval(id)
  }, [])

  const people = orbit?.people ?? []
  const waiting = people.filter((p) => p.waiting.length).sort((a, b) => b.last.localeCompare(a.last))
  const open = people.find((p) => p.space === pick) ?? null

  return (
    // A phone shows the orbit with the waiting list under it, or one person's chat; a wide screen shows the two side by side.
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <section
        aria-label="Team"
        className={cx('shrink-0 px-4 pb-6 md:px-10 lg:min-h-0 lg:min-w-0 lg:flex-1 lg:overflow-y-auto lg:pb-10', open && 'hidden lg:block')}
      >
        {error && <p className="text-sm text-error-primary">{error}</p>}
        {!orbit && !error && <p className="text-sm text-tertiary">Loading…</p>}
        {orbit && (
          <div className="relative mx-auto aspect-square w-full max-w-140">
            <button
              type="button"
              onClick={() => setPick(null)}
              aria-label="You: everyone waiting on you"
              className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center gap-2 rounded-xl p-1 outline-focus-ring focus-visible:outline-2"
            >
              <Face
                src={orbit.me?.avatar ?? null}
                name={orbit.me?.name ?? 'Me'}
                className={cx('size-20 text-2xl ring-4 sm:size-24', pick ? 'ring-transparent' : 'ring-brand')}
              />
              <span className="text-sm font-semibold text-primary">You</span>
            </button>
            {people.map((p, i) => {
              const angle = (i / people.length) * 2 * Math.PI - Math.PI / 2
              const n = p.waiting.length
              return (
                <button
                  key={p.space}
                  type="button"
                  onClick={() => setPick(p.space)}
                  aria-pressed={pick === p.space}
                  aria-label={`${p.name}${n ? `, ${n} waiting on you` : ''}`}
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
                        p.recent ? 'size-16 sm:size-20' : 'size-11 sm:size-14', // 12 around a phone-wide circle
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
      </section>
      <aside
        aria-label={open ? open.name : 'Waiting on you'}
        className={cx(
          'w-full min-w-0 flex-col border-secondary lg:flex lg:min-h-0 lg:w-110 lg:shrink-0 lg:border-l',
          open ? 'flex min-h-0 flex-1' : 'flex border-t lg:border-t-0',
        )}
      >
        {open ? (
          <>
            <div className="flex items-center gap-3 border-b border-secondary px-4 py-3 md:px-6">
              <p className="min-w-0 flex-1 text-sm text-tertiary">
                {open.waiting.length
                  ? `${open.waiting.length} ${open.waiting.length === 1 ? 'message' : 'messages'} waiting on you`
                  : 'Nothing waiting on you'}
              </p>
              <a
                href={askUrl(open, group, chats)}
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-solid px-3 py-1.5 text-sm font-semibold text-white outline-focus-ring hover:bg-brand-solid_hover focus-visible:outline-2"
              >
                <Stars02 aria-hidden="true" className="size-4" />
                Ask Claude
              </a>
            </div>
            <Thread key={open.space} space={open.space} label={open.name} uri={open.uri} backLabel="Team" onBack={() => setPick(null)} />
          </>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6">
            <h2 className="text-md font-semibold text-primary">Waiting on you</h2>
            {orbit && !waiting.length && <p className="mt-2 text-sm text-tertiary">Nobody is waiting on you right now.</p>}
            <ul className="mt-3 flex flex-col gap-1">
              {waiting.map((p) => (
                <li key={p.space}>
                  <button
                    type="button"
                    onClick={() => setPick(p.space)}
                    className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-2 py-2.5 text-left outline-focus-ring hover:bg-primary_hover focus-visible:outline-2"
                  >
                    <Face src={p.avatar} name={p.name} className="size-9 shrink-0 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{p.name}</span>
                        <span className="shrink-0 text-xs text-tertiary">{ago(p.last)}</span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-sm text-secondary">{p.waiting.at(-1)}</span>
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
