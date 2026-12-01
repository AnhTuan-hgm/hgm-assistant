'use client'

import { useCallback, useEffect, useState } from 'react'

export type ChatItem = { id: string; title: string; updatedAt: string; agent?: string; pinned?: boolean }
export type Group = { id: string; name: string; starred?: boolean; color?: string; chatIds: string[] }

/** Window events that tell every list and the sidebar to load again after a change made anywhere on the page. */
export const CHANGED = 'hgm-library-changed'
// The same news for every tab of /tabs (each tab is its own page): a rename in one shows in all.
const CHANNEL = 'hgm-library'
export const announce = () => {
  window.dispatchEvent(new Event(CHANGED))
  try {
    const channel = new BroadcastChannel(CHANNEL)
    channel.postMessage('changed') // delivered to the other tabs even though this end closes at once
    channel.close()
  } catch {}
}

export const send = (url: string, method: string, body: unknown) =>
  fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

/** Chats and groups from the server, loaded again whenever someone announces a change. `loaded` once both came. */
export function useLibrary() {
  const [chats, setChats] = useState<ChatItem[] | null>(null)
  const [groups, setGroups] = useState<Group[] | null>(null)
  const load = useCallback(() => {
    fetch('/api/chats')
      .then((r) => (r.ok ? r.json() : { chats: [] }))
      .then((d: { chats: ChatItem[] }) => setChats(d.chats))
      .catch(() => setChats([]))
    fetch('/api/groups')
      .then((r) => (r.ok ? r.json() : { groups: [] }))
      .then((d: { groups: Group[] }) => setGroups(d.groups))
      .catch(() => setGroups([]))
  }, [])
  useEffect(() => {
    load()
    window.addEventListener(CHANGED, load)
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL)
    if (channel) channel.onmessage = load
    return () => {
      window.removeEventListener(CHANGED, load)
      channel?.close()
    }
  }, [load])
  return { chats: chats ?? [], groups: groups ?? [], loaded: chats !== null && groups !== null }
}

/** Put a chat in a group, next to `target` (after it with `after`) or else at the top; null takes it out of every group. */
export const placeChat = (chat: string, group: string | null, target?: string, after = false) =>
  send('/api/groups', 'PUT', { chat, group, target, after }).then(announce)

/** A group's chats in its own order (its chatIds), skipping ids whose chat is gone. */
export function chatsOf(group: Group, chats: ChatItem[]) {
  const byId = new Map(chats.map((c) => [c.id, c]))
  return group.chatIds.map((id) => byId.get(id)).filter((c): c is ChatItem => Boolean(c))
}

/** "just now", "5m ago", "3h ago", "2d ago", then a date. */
export function ago(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' })
}
