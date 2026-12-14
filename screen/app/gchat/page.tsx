'use client'

import { useT } from '@/lib/i18n'
import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Plus, SearchLg } from '@untitledui/icons'
import { RenameDialog } from '@/components/dialogs'
import { SpaceRow, SpaceSections, changeSections, type Section, type Space } from '@/components/gchat-sections'
import { Thread } from '@/components/gchat-thread'
import { cx } from '@/lib/cx'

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
  const { t: ui } = useT()
  const router = useRouter()
  const current = useSearchParams().get('space')
  const [spaces, setSpaces] = useState<Space[] | null>(null)
  const [error, setError] = useState('')
  const [find, setFind] = useState('')
  const [sections, setSections] = useState<Section[] | null>(null)
  const [adding, setAdding] = useState(false)

  // The list, and again each minute: a new message moves its space to the top.
  useEffect(() => {
    const load = () =>
      fetch('/api/gchat/spaces')
        .then((r) => r.json().then((j) => (r.ok ? (setSpaces(j.spaces), setError('')) : setError(j.error ?? 'Could not load Google Chat.'))))
        .catch(() => setError('Could not reach the server.'))
    load()
    const id = setInterval(load, 60_000)
    fetch('/api/gchat/sections')
      .then((r) => r.json())
      .then((j) => j.sections && setSections(j.sections))
      .catch(() => setSections([])) // the list still shows, in Other
    return () => clearInterval(id)
  }, [])

  const shown = (spaces ?? []).filter((s) => s.label.toLowerCase().includes(find.trim().toLowerCase()))
  const open = spaces?.find((s) => s.name === current) ?? null
  const choose = (name: string | null) => router.replace(name ? `/gchat?space=${encodeURIComponent(name)}` : '/gchat')

  return (
    <main className="flex min-h-0 min-w-0 flex-1">
      <nav
        aria-label={ui("Chat spaces")}
        className={cx('flex w-full min-w-0 flex-col border-secondary lg:w-80 lg:shrink-0 lg:border-r', current && 'hidden lg:flex')}
      >
        <header className="flex items-center gap-2 px-4 pt-6 pb-3">
          <h1 className="min-w-0 flex-1 text-lg font-semibold text-primary">Google Chat</h1>
          <button
            type="button"
            aria-label={ui("New section")}
            title={ui("New section")}
            onClick={() => setAdding(true)}
            className="flex size-7 cursor-pointer items-center justify-center rounded-md text-secondary outline-focus-ring hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
          >
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </header>
        <label className="mx-3 mb-2 flex h-9 items-center gap-2 rounded-lg bg-primary_hover px-3 focus-within:ring-2 focus-within:ring-brand">
          <SearchLg aria-hidden="true" className="size-4 shrink-0 text-tertiary" />
          <input
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder={ui("Find a space or person")}
            aria-label={ui("Find a space or person")}
            className="min-w-0 flex-1 bg-transparent text-sm text-primary outline-hidden placeholder:text-tertiary"
          />
        </label>
        {error && <p className="px-4 py-2 text-sm text-error-primary">{error}</p>}
        {!spaces && !error && <p className="px-4 py-2 text-sm text-tertiary">{ui("Loading…")}</p>}
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {find.trim() || !sections ? (
            // Searching looks through every space, Hidden ones too, newest first.
            <ul>
              {shown.map((s) => (
                <li key={s.name}>
                  <SpaceRow space={s} current={s.name === current} onChoose={() => choose(s.name)} />
                </li>
              ))}
            </ul>
          ) : (
            spaces && <SpaceSections spaces={spaces} sections={sections} onSections={setSections} current={current} onChoose={choose} />
          )}
        </div>
      </nav>
      {adding && (
        <RenameDialog
          title={ui("New section")}
          initial=""
          maxLength={40}
          onClose={() => setAdding(false)}
          onSave={async (name) => {
            const e = await changeSections('POST', { name }, setSections)
            if (!e) setAdding(false)
            return e
          }}
        />
      )}
      {current ? (
        <Thread key={current} space={current} label={open?.label ?? ''} uri={open?.uri ?? null} onBack={() => choose(null)} />
      ) : (
        <p className="hidden flex-1 items-center justify-center text-sm text-tertiary lg:flex">{ui("Pick a space or a person on the left.")}</p>
      )}
    </main>
  )
}
