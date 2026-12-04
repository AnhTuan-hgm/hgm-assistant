'use client'

import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type DragEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Calendar, CheckCircle, CheckDone01, ChevronRight, ClipboardCheck, Clock, MessageChatCircle, Plus, Stars02, Users01 } from '@untitledui/icons'
import { ChatMenu } from '@/components/chat-menu'
import { RenameDialog } from '@/components/dialogs'
import { GroupIcon, groupLabel, isAgents, isTeam } from '@/components/group-icon'
import { GroupMenu } from '@/components/group-menu'
import { dotsButton } from '@/components/menu-styles'
import { MobileNavigationHeader } from '@/components/mobile-header'
import { NavItemBase } from '@/components/nav-item'
import { Wordmark } from '@/components/wordmark'
import { cx } from '@/lib/cx'
import { inTab } from '@/lib/frame'
import { useT } from '@/lib/i18n'
import { announce, chatsOf, placeChat, send, useLibrary, type ChatItem, type Group } from '@/lib/use-library'

// In the tab row its own icons open New chat, Calendar, Google Chat and Asana, and Home is Recents, so the sidebar leaves
// those out and starts with the groups (AnhTuan's Loom, 2026-10-28). A phone has no tab row and keeps them.
const nothing = () => () => {}
const useInTab = () => useSyncExternalStore(nothing, inTab, () => false)

// The sidebar's width and which groups are closed are this browser's own: localStorage, read through
// useSyncExternalStore so the server render (the fallback) and the browser agree without an effect. The AI page keeps its
// panel widths with the same two (components/agent-orbit.tsx).
const STORE_EVENT = 'hgm-sidebar-store'
const subscribe = (cb: () => void) => {
  window.addEventListener(STORE_EVENT, cb)
  return () => window.removeEventListener(STORE_EVENT, cb)
}
export const useStored = (key: string, fallback: string) =>
  useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key) ?? fallback
      } catch {
        return fallback
      }
    },
    () => fallback,
  )
export const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {}
  window.dispatchEvent(new Event(STORE_EVENT))
}

const WIDTH_KEY = 'hgm-sidebar-width'
const MIN_W = 224
const MAX_W = 560
const DEFAULT_W = 280
const clampW = (w: number) => Math.min(MAX_W, Math.max(MIN_W, Math.round(w)))
const writeWidth = (w: number) => store(WIDTH_KEY, String(clampW(w)))

// Groups start open; this keeps the ids of the ones closed.
const CLOSED_KEY = 'hgm-closed-groups'
const parseIds = (raw: string): string[] => {
  try {
    const ids = JSON.parse(raw)
    return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

const sectionLabel = 'px-2 text-xs font-semibold text-quaternary'
// Edge to edge like Figma's: the negative margin cancels the nav's side padding.
const divider = <div aria-hidden="true" className="-mx-2 my-3 h-px bg-border-secondary lg:-mx-4" />

/**
 * A group's chats, indented under it in the sidebar, each with its own ⋯ menu. The open chat is highlighted; its id is
 * in the address (`?chat=`), which needs a Suspense boundary around this.
 */
function GroupChats({ groupId, chats, groups }: { groupId: string; chats: ChatItem[]; groups: Group[] }) {
  const { t } = useT()
  const params = useSearchParams()
  const [line, setLine] = useState<{ id: string; after: boolean } | null>(null) // where a dragged chat would land
  const below = (e: DragEvent) => {
    const box = e.currentTarget.getBoundingClientRect()
    return e.clientY > box.top + box.height / 2
  }
  const current = params.get('chat')
  // A new chat started from this group's menu (`/?group=`) shows at once, unnamed, until its first reply saves it and
  // the real row takes its place. Leaving before that leaves nothing behind.
  const pending = usePathname() === '/' && !current && params.get('group') === groupId
  if (chats.length === 0 && !pending) return <p className="py-1.5 pl-14 text-xs text-quaternary">{t('No chats yet', 'Chưa có đoạn chat nào')}</p>
  return (
    <ul className="flex flex-col">
      {pending && (
        <li className="py-px">
          <span aria-current="page" className="flex h-8 items-center rounded-md bg-secondary pr-9 pl-14 text-sm text-secondary_hover">
            {t('New chat', 'Chat mới')}
          </span>
        </li>
      )}
      {chats.map((c, i) => (
        // A chat dragged onto another lands just above or below it, at the line, here or from another group or Recents.
        // The drop is marked handled, so the group's own drop (which puts a chat on top) only clears its outline.
        <li
          key={c.id}
          className="group/chat relative py-px"
          draggable
          onDragStart={(e) => e.dataTransfer.setData('text/plain', c.id)}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes('text/plain') || e.dataTransfer.types.includes('application/x-hgm-group')) return
            e.preventDefault()
            const after = below(e)
            if (line?.id !== c.id || line.after !== after) setLine({ id: c.id, after })
          }}
          onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setLine(null)}
          onDrop={(e) => {
            const moved = e.dataTransfer.getData('text/plain')
            setLine(null)
            if (!moved) return
            e.preventDefault()
            placeChat(moved, groupId, c.id, below(e))
          }}
        >
          {/* A plain link: the conversation page starts its session on a full load. */}
          <a
            href={`/?chat=${c.id}`}
            aria-current={c.id === current ? 'page' : undefined}
            className={cx(
              'flex h-8 items-center rounded-md pr-9 pl-14 text-sm text-secondary outline-focus-ring transition duration-100 ease-linear hover:bg-primary_hover hover:text-secondary_hover focus-visible:outline-2',
              c.id === current && 'bg-secondary text-secondary_hover hover:bg-secondary_hover',
            )}
          >
            <span className="truncate">{c.title || t('Untitled', 'Chưa đặt tên')}</span>
          </a>
          <ChatMenu
            chat={c}
            groups={groups}
            className="absolute top-1/2 right-1 -translate-y-1/2 lg:opacity-0 lg:group-hover/chat:opacity-100 lg:focus-visible:opacity-100"
            onMoveUp={i > 0 ? () => placeChat(c.id, groupId, chats[i - 1].id) : undefined}
            onMoveDown={i < chats.length - 1 ? () => placeChat(c.id, groupId, chats[i + 1].id, true) : undefined}
          />
          {line?.id === c.id && (
            <span
              aria-hidden="true"
              className={cx('pointer-events-none absolute inset-x-2 h-0.5 rounded-full bg-fg-brand-primary', line.after ? '-bottom-px' : '-top-px')}
            />
          )}
        </li>
      ))}
    </ul>
  )
}

/**
 * Figma-style sidebar: places, not chats. New chat, Recents, then Starred groups and the other Groups, each a folder
 * whose chats sit indented under it. The arrow, or a double-click on the group, opens and closes it; a click opens the
 * group's page. Each group has a ⋯ menu and takes chats dropped on it. The right edge is a drag handle (arrow keys too;
 * double-click resets). Below lg it lives in the mobile header's drawer.
 */
export function ChatSidebar() {
  const { t } = useT()
  const path = usePathname()
  const router = useRouter()
  const { chats, groups } = useLibrary()
  const stored = Number(useStored(WIDTH_KEY, String(DEFAULT_W))) || DEFAULT_W
  const closed = parseIds(useStored(CLOSED_KEY, '[]'))
  const toggle = (id: string) => store(CLOSED_KEY, JSON.stringify(closed.includes(id) ? closed.filter((x) => x !== id) : [...closed, id]))
  const [dragW, setDragW] = useState<number | null>(null)
  const width = clampW(dragW ?? stored)
  const [naming, setNaming] = useState<Group | null>(null)
  const dragging = useRef<Group | null>(null)
  const [dropAt, setDropAt] = useState<{ id: string; after: boolean } | null>(null)
  const [chatOver, setChatOver] = useState<string | null>(null) // the group a dragged chat would land in

  // A new chat started from a closed group opens that group, so its "New chat" row is in sight. Read from storage, not
  // `closed`: on the first render that is still the server's empty list. `/?group=` is always a full load.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const g = q.get('group')
    if (!g || q.get('chat')) return
    let ids: string[] = []
    try {
      ids = parseIds(localStorage.getItem(CLOSED_KEY) ?? '[]')
    } catch {}
    if (ids.includes(g)) store(CLOSED_KEY, JSON.stringify(ids.filter((x) => x !== g)))
  }, [])

  // "+" makes the group at once, unnamed, then offers the name; closing the dialog keeps "Untitled group".
  const newGroup = async () => {
    const r = await send('/api/groups', 'POST', { name: 'Untitled group' }).catch(() => null)
    if (!r?.ok) return
    const { group } = (await r.json()) as { group: Group }
    announce()
    setNaming(group)
  }
  const moveGroup = (id: string, target: string, after: boolean) => send('/api/groups', 'PATCH', { id, target, after }).then(announce)

  const drop = (group: string) => (e: DragEvent) => {
    e.preventDefault()
    const chat = e.dataTransfer.getData('text/plain')
    if (chat) send('/api/groups', 'PUT', { chat, group }).then(announce)
  }

  const startResize = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const handle = e.currentTarget
    handle.setPointerCapture(e.pointerId)
    const startX = e.clientX
    const startW = width
    const at = (x: number) => clampW(startW + x - startX)
    const moved = (ev: globalThis.PointerEvent) => setDragW(at(ev.clientX))
    const done = (ev: globalThis.PointerEvent) => {
      handle.removeEventListener('pointermove', moved)
      handle.removeEventListener('pointerup', done)
      writeWidth(at(ev.clientX))
      setDragW(null)
    }
    handle.addEventListener('pointermove', moved)
    handle.addEventListener('pointerup', done)
  }
  const resizeKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -16, ArrowRight: 16 }[e.key]
    if (!step) return
    e.preventDefault()
    writeWidth(width + step)
  }

  const row = (g: Group, i: number, list: Group[]) => {
    const href = `/groups/${g.id}`
    const label = groupLabel(g.name)
    // The TEAM group lists no chats here: its page is the orbit, which opens each person's chat (AnhTuan's Loom, 2026-10-23).
    // The AI group is the same with the AI team around him.
    const team = isTeam(label) || isAgents(label)
    const open = !team && !closed.includes(g.id)
    // A plain click on the group's link goes through the router, so the sidebar stays and the second click of a
    // double-click lands here (a full load would swallow it). Group pages start no session, so that is safe. Clicks in
    // the ⋯ menu reach this div through React's portal too, hence the check that the link is the row's own.
    const onLink = (e: MouseEvent) => e.currentTarget.contains((e.target as Element).closest('a'))
    const click = (e: MouseEvent) => {
      if (!onLink(e) || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      // In the tab row the TEAM link opens its own tab (components/frame-bridge.tsx); moving this page too would take Home
      // with it. React's handlers run before the bridge's (both sit on document), so this one has to step aside itself.
      if (team && inTab()) return
      e.preventDefault()
      if (path !== href) router.push(href)
    }
    return (
      // A chat dragged anywhere over the group, its name or the chats under it, lands in it; the outline says where.
      // Group drags are the row's business: this lets them pass (dragging.current is set only for those).
      <li
        key={g.id}
        className={cx('rounded-md py-px', chatOver === g.id && 'bg-white/5 ring-1 ring-brand')}
        onDragOver={(e) => {
          if (dragging.current || !e.dataTransfer.types.includes('text/plain')) return
          e.preventDefault()
          if (chatOver !== g.id) setChatOver(g.id)
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setChatOver(null)}
        onDrop={(e) => {
          setChatOver(null)
          if (dragging.current || e.defaultPrevented) return // a group drag, or a chat already placed by a row above
          drop(g.id)(e)
        }}
      >
        {/* Draggable: a group dropped on another group of its own section lands above or below it, at the line. */}
        <div
          className="group/row relative"
          draggable
          onDragStart={(e) => {
            e.dataTransfer.clearData() // the link's own URL must not read as a chat id on drop
            e.dataTransfer.setData('application/x-hgm-group', g.id)
            e.dataTransfer.effectAllowed = 'move'
            dragging.current = g
          }}
          onDragEnd={() => {
            dragging.current = null
            setDropAt(null)
          }}
          onDragOver={(e) => {
            const d = dragging.current
            if (!d || d.id === g.id || !!d.starred !== !!g.starred) return
            e.preventDefault()
            const box = e.currentTarget.getBoundingClientRect()
            const after = e.clientY > box.top + box.height / 2
            if (dropAt?.id !== g.id || dropAt.after !== after) setDropAt({ id: g.id, after })
          }}
          onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDropAt(null)}
          onDrop={(e) => {
            const d = dragging.current
            if (!d) return
            e.preventDefault()
            const box = e.currentTarget.getBoundingClientRect()
            setDropAt(null)
            moveGroup(d.id, g.id, e.clientY > box.top + box.height / 2)
          }}
          onClickCapture={click}
          onDoubleClick={(e) => onLink(e) && toggle(g.id)}
        >
          <button
            type="button"
            hidden={team}
            aria-expanded={open}
            aria-label={`${open ? t('Close', 'Đóng') : t('Open', 'Mở')} ${label}`}
            onClick={() => toggle(g.id)}
            className="absolute top-1/2 left-1 z-10 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-secondary outline-focus-ring hover:text-primary focus-visible:outline-2"
          >
            <ChevronRight aria-hidden="true" className={cx('size-3.5 transition-transform duration-100', open && 'rotate-90')} />
          </button>
          {/* The TEAM orbit gets a tab of its own in the tab row (AnhTuan's Loom, 2026-10-23: "can it appear on a new tab"). */}
          <NavItemBase
            href={href}
            current={path === href}
            ownTab={team}
            leading={<GroupIcon name={g.name} color={g.color} className="mr-2" />}
            className="pr-9 pl-7"
          >
            {label}
          </NavItemBase>
          <GroupMenu
            group={g}
            className="absolute top-1/2 right-1 -translate-y-1/2 lg:opacity-0 lg:group-hover/row:opacity-100 lg:focus-visible:opacity-100"
            onDeleted={() => path === href && router.push('/recents')}
            onMoveUp={i > 0 ? () => moveGroup(g.id, list[i - 1].id, false) : undefined}
            onMoveDown={i < list.length - 1 ? () => moveGroup(g.id, list[i + 1].id, true) : undefined}
          />
          {dropAt?.id === g.id && (
            <span
              aria-hidden="true"
              className={cx('pointer-events-none absolute inset-x-2 h-0.5 rounded-full bg-fg-brand-primary', dropAt.after ? '-bottom-px' : '-top-px')}
            />
          )}
        </div>
        {open && (
          <Suspense fallback={null}>
            <GroupChats groupId={g.id} chats={chatsOf(g, chats)} groups={groups} />
          </Suspense>
        )}
      </li>
    )
  }
  const starred = groups.filter((g) => g.starred)
  const others = groups.filter((g) => !g.starred)
  const tabbed = useInTab()
  // How many things the AI team waits on him for (lib/todo.mjs), again each minute.
  const [todoCount, setTodoCount] = useState(0)
  useEffect(() => {
    const load = () =>
      fetch('/api/todo')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setTodoCount(j.items.length))
        .catch(() => {})
    load()
    const t = setInterval(load, 60_000)
    return () => clearInterval(t)
  }, [])
  const aiGroup = groups.find((g) => isAgents(groupLabel(g.name)))
  const teamGroup = groups.find((g) => isTeam(groupLabel(g.name)))

  const content = (
    <aside className="flex h-full w-full max-w-full flex-col overflow-auto border-secondary bg-sidebar pt-4 md:border-r lg:w-(--sidebar-w) lg:pt-5">
      <div className="px-4 lg:px-5">
        <Wordmark />
      </div>
      <nav aria-label={t('Library', 'Thư viện')} className="mt-5 flex flex-col px-2 pb-4 lg:px-4">
        {!tabbed && (
          <>
            <NavItemBase href="/" icon={Plus}>
              {t('New chat', 'Chat mới')}
            </NavItemBase>
            <NavItemBase href="/recents" icon={Clock} current={path === '/recents'}>
              {t('Recents', 'Gần đây')}
            </NavItemBase>
            <NavItemBase href="/calendar" icon={Calendar} current={path === '/calendar'}>
              {t('Calendar', 'Lịch')}
            </NavItemBase>
            <NavItemBase href="/gchat" icon={MessageChatCircle} current={path === '/gchat'}>
              Google Chat
            </NavItemBase>
            <NavItemBase href="/asana" icon={CheckCircle} current={path === '/asana'}>
              Asana
            </NavItemBase>
          </>
        )}
        {/* The AI team, his web team and what they wait on him for, above the groups (AnhTuan's Loom, 2026-10-28). */}
        {aiGroup && (
          <NavItemBase href={`/groups/${aiGroup.id}`} icon={Stars02} current={path === `/groups/${aiGroup.id}`} ownTab>
            {t('AI team', 'Đội ngũ AI')}
          </NavItemBase>
        )}
        {teamGroup && (
          <NavItemBase href={`/groups/${teamGroup.id}`} icon={Users01} current={path === `/groups/${teamGroup.id}`} ownTab>
            {t('Web team', 'Đội ngũ Web')}
          </NavItemBase>
        )}
        <NavItemBase href="/todo" icon={CheckDone01} current={path === '/todo'} ownTab>
          <span className="flex flex-1 items-center justify-between gap-2">
            {t('My to-do', 'Việc của anh')}
            {todoCount > 0 && <span className="rounded-full bg-error-solid px-1.5 text-xs font-semibold text-white">{todoCount}</span>}
          </span>
        </NavItemBase>
        {/* What was done yesterday and today, its own page under My to-do (AnhTuan's Loom, 2026-10-28: "another tab
            underneath this ... summary ... the same font like the other one"). */}
        <NavItemBase href="/summary" icon={ClipboardCheck} current={path === '/summary'} ownTab>
          {t('Summary', 'Tổng kết')}
        </NavItemBase>
        {starred.length > 0 && (
          <>
            {divider}
            <p className={sectionLabel}>{t('Starred', 'Đã gắn sao')}</p>
            <ul className="mt-1 flex flex-col">{starred.map(row)}</ul>
          </>
        )}
        {divider}
        <div className="flex items-center justify-between">
          <p className={sectionLabel}>{t('Groups', 'Nhóm')}</p>
          <button type="button" aria-label={t('New group', 'Tạo nhóm mới')} onClick={newGroup} className={dotsButton}>
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </div>
        <ul className="mt-1 flex flex-col">{others.map(row)}</ul>
        {groups.length === 0 && <p className="px-2 py-2 text-sm text-tertiary">{t('No groups yet', 'Chưa có nhóm nào')}</p>}
      </nav>
    </aside>
  )

  if (path === '/tabs') return null // the tab row is the whole page there, and a page in one of its tabs hides this (in-tab)
  return (
    <>
      <div className="hgm-sidebar contents">
        <MobileNavigationHeader>{content}</MobileNavigationHeader>
        <div className="relative hidden lg:flex lg:shrink-0" style={{ '--sidebar-w': `${width}px` } as React.CSSProperties}>
          {content}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t('Resize the sidebar', 'Đổi kích thước thanh bên')}
            aria-valuemin={MIN_W}
            aria-valuemax={MAX_W}
            aria-valuenow={width}
            tabIndex={0}
            onPointerDown={startResize}
            onKeyDown={resizeKey}
            onDoubleClick={() => writeWidth(DEFAULT_W)}
            title={t('Drag to resize, double-click to reset', 'Kéo để đổi kích thước, nhấp đúp để đặt lại')}
            className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none outline-hidden hover:bg-fg-brand-primary/20 focus-visible:bg-fg-brand-primary/30 active:bg-fg-brand-primary/30"
          />
        </div>
      </div>
      {naming && (
        <RenameDialog
          title={t('Name the group', 'Đặt tên nhóm')}
          initial={naming.name}
          maxLength={40}
          withIcon
          color={naming.color}
          onClose={() => setNaming(null)}
          onSave={async (name) => {
            const r = await send('/api/groups', 'PATCH', { id: naming.id, name }).catch(() => null)
            if (!r?.ok) return t('Could not rename it. Try again.', 'Không đổi tên được. Vui lòng thử lại.')
            setNaming(null)
            announce()
            return null
          }}
        />
      )}
    </>
  )
}
