'use client'

import { useEffect, useState } from 'react'
import { type ChatItem } from '@/lib/use-library'

/**
 * Sophia's chat beside the Summary and the Daily update (AnhTuan's Loom, 2026-11-10: "a message with Sophia ... I can talk
 * with or message Sophia"). It is the same chat the AI team page opens for her: her newest saved chat, else a new one, shown
 * in the page's own chat view inside a frame (`in-tab`, no sidebar; components/agent-orbit.tsx does the same).
 */
export function SophiaChat() {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let gone = false
    fetch('/api/chats')
      .then((r) => (r.ok ? r.json() : { chats: [] }))
      .then((d: { chats: ChatItem[] }) => {
        if (gone) return
        const last = d.chats.find((c) => c.agent === 'sophia')
        setSrc(last ? `/?chat=${last.id}&in-tab` : '/?agent=sophia&in-tab')
      })
      .catch(() => !gone && setSrc('/?agent=sophia&in-tab'))
    return () => {
      gone = true
    }
  }, [])

  return (
    <section aria-label="Chat with Sophia" className="flex h-[70dvh] flex-col overflow-hidden rounded-xl bg-primary_hover ring-1 ring-secondary ring-inset xl:h-[calc(100dvh-7rem)]">
      <h2 className="px-4 pt-4 text-md font-semibold text-primary">Sophia</h2>
      {src && <iframe src={src} title="Chat with Sophia" className="mt-2 min-h-0 w-full flex-1 bg-primary" />}
    </section>
  )
}
