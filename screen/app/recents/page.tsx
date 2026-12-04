'use client'

import { useT } from '@/lib/i18n'
import { Clock } from '@untitledui/icons'
import { ChatList } from '@/components/chat-list'
import { useLibrary } from '@/lib/use-library'

/** Every chat, newest first, Figma's "Recents". Starts no brain: a row opens its chat. */
export default function RecentsPage() {
  const { t: ui } = useT()
  const { chats, groups, loaded } = useLibrary()
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
      <header className="flex items-center gap-3 px-6 pt-8 pb-4 md:px-10">
        <Clock aria-hidden="true" className="size-6 text-fg-quaternary" />
        <h1 className="text-display-xs font-semibold text-primary">{ui("Recents")}</h1>
      </header>
      <div className="px-3 pb-10 md:px-7">
        {!loaded ? (
          <p className="px-3 text-sm text-tertiary">{ui("Loading…")}</p>
        ) : chats.length === 0 ? (
          <p className="px-3 text-sm text-tertiary">{ui("No chats yet. Start one with New chat.")}</p>
        ) : (
          <ChatList chats={chats} groups={groups} showGroup />
        )}
      </div>
    </main>
  )
}
