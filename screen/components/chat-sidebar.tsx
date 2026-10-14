'use client'

import { useEffect, useState, useSyncExternalStore, type DragEvent } from 'react'
import { ChevronRight, FolderPlus, Plus } from '@untitledui/icons'
import { MobileNavigationHeader } from '@/components/mobile-header'
import { NavItemBase } from '@/components/nav-item'
import { Wordmark } from '@/components/wordmark'
import { cx } from '@/lib/cx'

export type ChatItem = { id: string; title: string; updatedAt: string }
type Group = { id: string; name: string; chatIds: string[] }

// Folded group ids live in localStorage as a JSON string, read through useSyncExternalStore so the server render
// (nothing folded) and the browser agree without an effect. The string itself is the snapshot, so it is stable.
const COLLAPSED_KEY = 'hgm-collapsed-groups'
const EVENT = 'hgm-collapsed-change'
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb)
  return () => window.removeEventListener(EVENT, cb)
}
const snapshot = () => {
  try {
    return localStorage.getItem(COLLAPSED_KEY) ?? '[]'
  } catch {
    return '[]'
  }
}
const writeCollapsed = (ids: string[]) => {
  try {
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify(ids))
  } catch {}
  window.dispatchEvent(new Event(EVENT))
}

const json = (method: string, body: unknown) => fetch('/api/groups', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

/**
 * Untitled UI simple sidebar: always shown from lg up, behind the mobile header's menu below that. Hovering it widens
 * it so long chat titles read in full. Groups come from /api/groups; a chat is dragged onto a group header to join
 * it, or onto "Chats" to leave. Which groups are folded is this browser's business only (localStorage).
 */
export function ChatSidebar({ chats, current }: { chats: ChatItem[]; current: string }) {
  const [groups, setGroups] = useState<Group[]>([])
  const collapsed: string[] = JSON.parse(useSyncExternalStore(subscribe, snapshot, () => '[]'))

  useEffect(() => {
    fetch('/api/groups')
      .then((r) => (r.ok ? r.json() : { groups: [] }))
      .then((d: { groups: Group[] }) => setGroups(d.groups))
      .catch(() => {})
  }, [])

  const toggle = (id: string) => {
    writeCollapsed(collapsed.includes(id) ? collapsed.filter((c) => c !== id) : [...collapsed, id])
  }
  const create = () =>
    json('POST', { name: 'New group' })
      .then((r) => r.json())
      .then((d: { group: Group }) => setGroups((g) => [...g, d.group]))
  const rename = (id: string, name: string) => {
    setGroups((g) => g.map((x) => (x.id === id ? { ...x, name } : x)))
    json('PATCH', { id, name })
      .then((r) => r.json())
      .then((d: { group?: Group }) => d.group && setGroups((g) => g.map((x) => (x.id === id ? d.group! : x))))
  }
  const drop = (group: string | null) => (e: DragEvent) => {
    e.preventDefault()
    const chat = e.dataTransfer.getData('text/plain')
    if (chat) json('PUT', { chat, group }).then((r) => r.json()).then((d: { groups?: Group[] }) => d.groups && setGroups(d.groups))
  }
  const allow = (e: DragEvent) => e.preventDefault()

  const grouped = new Set(groups.flatMap((g) => g.chatIds))
  const byId = new Map(chats.map((c) => [c.id, c]))
  const list = (items: ChatItem[]) => (
    <ul className="flex flex-col">
      {items.map((c) => (
        <li key={c.id} className="py-px" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', c.id)}>
          <NavItemBase href={`/?chat=${c.id}`} current={c.id === current}>
            {c.title || 'Untitled'}
          </NavItemBase>
        </li>
      ))}
    </ul>
  )

  const content = (
    <aside className="flex h-full w-full max-w-full flex-col overflow-auto border-primary bg-primary pt-4 transition-[width] duration-200 md:border-r lg:w-70 lg:pt-5 lg:hover:w-96">
      <div className="px-4 lg:px-5">
        <Wordmark />
      </div>
      <nav aria-label="Chats" className="mt-5 flex flex-col px-2 pb-4 lg:px-4">
        <NavItemBase href="/" icon={Plus}>
          New chat
        </NavItemBase>
        <button
          type="button"
          onClick={create}
          className="group/item flex max-h-9 w-full cursor-pointer items-center rounded-md p-2 text-sm font-semibold text-secondary outline-focus-ring transition duration-100 ease-linear hover:bg-primary_hover hover:text-secondary_hover focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <FolderPlus aria-hidden="true" className="mr-2 size-5 shrink-0 text-fg-quaternary group-hover/item:text-fg-quaternary_hover" />
          New group
        </button>
        {groups.map((g) => (
          <GroupRow key={g.id} group={g} open={!collapsed.includes(g.id)} onToggle={() => toggle(g.id)} onRename={(name) => rename(g.id, name)} onDrop={drop(g.id)} onDragOver={allow}>
            {list(g.chatIds.map((id) => byId.get(id)).filter((c): c is ChatItem => Boolean(c)))}
          </GroupRow>
        ))}
        <p className="mt-5 mb-1 px-2 text-xs font-semibold text-quaternary" onDrop={drop(null)} onDragOver={allow}>
          Chats
        </p>
        {list(chats.filter((c) => !grouped.has(c.id)))}
        {chats.length === 0 && <p className="px-2 py-2 text-sm text-tertiary">No chats yet</p>}
      </nav>
    </aside>
  )

  return (
    <>
      <MobileNavigationHeader>{content}</MobileNavigationHeader>
      <div className="hidden lg:flex lg:shrink-0">{content}</div>
    </>
  )
}

/** Click folds or opens the group; double-click renames it in place (Enter or blur keeps, Escape drops). */
function GroupRow({
  group,
  open,
  onToggle,
  onRename,
  onDrop,
  onDragOver,
  children,
}: {
  group: Group
  open: boolean
  onToggle: () => void
  onRename: (name: string) => void
  onDrop: (e: DragEvent) => void
  onDragOver: (e: DragEvent) => void
  children: React.ReactNode
}) {
  const [editing, setEditing] = useState(false)
  const commit = (name: string) => {
    setEditing(false)
    if (name.trim() && name.trim() !== group.name) onRename(name)
  }
  return (
    <section className="mt-3" onDrop={onDrop} onDragOver={onDragOver}>
      {editing ? (
        <input
          autoFocus
          defaultValue={group.name}
          aria-label="Group name"
          maxLength={40}
          onBlur={(e) => commit(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit(e.currentTarget.value)
            if (e.key === 'Escape') setEditing(false)
          }}
          className="h-7 w-full rounded-md bg-primary px-2 text-xs font-semibold text-primary ring-1 ring-brand outline-hidden"
        />
      ) : (
        <button
          type="button"
          onClick={onToggle}
          onDoubleClick={() => setEditing(true)}
          aria-expanded={open}
          title="Click to fold, double-click to rename"
          className="flex h-7 w-full cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-semibold text-quaternary outline-focus-ring select-none hover:bg-primary_hover focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <ChevronRight aria-hidden="true" className={cx('size-3.5 shrink-0 transition-transform duration-150', open && 'rotate-90')} />
          <span className="truncate">{group.name}</span>
        </button>
      )}
      {open && children}
    </section>
  )
}
