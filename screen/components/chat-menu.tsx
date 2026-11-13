'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronRight, DotsHorizontal, Edit05, Folder, Trash01 } from '@untitledui/icons'
import { Button as AriaButton, Menu, MenuItem, MenuTrigger, Popover, Separator, SubmenuTrigger } from 'react-aria-components'
import { ConfirmDialog, RenameDialog } from '@/components/dialogs'
import { GroupIcon, groupLabel } from '@/components/group-icon'
import { dotsButton, item, itemIcon, popover } from '@/components/menu-styles'
import { cx } from '@/lib/cx'
import { announce, send, type ChatItem, type Group } from '@/lib/use-library'

/**
 * Rename a chat, then tell every list and tab (announce), so each shows the new name. The ⋯ menu's Rename… and a
 * double-click on a chat in an agent's chats (agent-orbit.tsx; AnhTuan in Olivia's chat, 2026-11-13).
 */
export function RenameChat({ chat, onClose }: { chat: ChatItem; onClose: () => void }) {
  return (
    <RenameDialog
      title="Rename chat"
      initial={chat.title}
      maxLength={60}
      onClose={onClose}
      onSave={async (name) => {
        const r = await send('/api/chats', 'PATCH', { id: chat.id, title: name }).catch(() => null)
        if (!r?.ok) return 'Could not rename it. Try again.'
        onClose()
        announce()
        return null
      }}
    />
  )
}

/**
 * A chat's ⋯ menu: Rename…, Move to group, Delete, with its own dialogs. Used by the main-area lists and the sidebar
 * tree. Deleting the chat that is open starts a new one with a full load (the conversation page starts on load).
 */
export function ChatMenu({
  chat,
  groups,
  className,
  onMoveUp,
  onMoveDown,
}: {
  chat: ChatItem
  groups: Group[]
  className?: string
  /** Given inside a group's list (the keyboard twin of dragging a chat); each is left out at the list's edge. */
  onMoveUp?: () => void
  onMoveDown?: () => void
}) {
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null)
  const title = chat.title || 'Untitled'
  const groupId = groups.find((g) => g.chatIds.includes(chat.id))?.id ?? null
  const move = (group: string | null) => send('/api/groups', 'PUT', { chat: chat.id, group }).then(announce)

  return (
    <>
      <MenuTrigger>
        <AriaButton aria-label={`Options for ${title}`} className={cx(dotsButton, className)}>
          <DotsHorizontal aria-hidden="true" className="size-4" />
        </AriaButton>
        <Popover placement="bottom end" className={popover}>
          <Menu
            className="outline-hidden"
            onAction={(key) => {
              if (key === 'up') onMoveUp?.()
              else if (key === 'down') onMoveDown?.()
              else if (key === 'rename' || key === 'delete') setDialog(key)
            }}
          >
            {onMoveUp && (
              <MenuItem id="up" className={item}>
                <ArrowUp aria-hidden="true" className={itemIcon} />
                Move up
              </MenuItem>
            )}
            {onMoveDown && (
              <MenuItem id="down" className={item}>
                <ArrowDown aria-hidden="true" className={itemIcon} />
                Move down
              </MenuItem>
            )}
            <MenuItem id="rename" className={item}>
              <Edit05 aria-hidden="true" className={itemIcon} />
              Rename…
            </MenuItem>
            {groups.length > 0 && (
              <SubmenuTrigger>
                <MenuItem id="move" className={item}>
                  <Folder aria-hidden="true" className={itemIcon} />
                  Move to group
                  <ChevronRight aria-hidden="true" className="ml-auto size-4 text-secondary" />
                </MenuItem>
                <Popover className={popover} offset={-4}>
                  <Menu className="outline-hidden" onAction={(key) => move(key === 'none' ? null : String(key))}>
                    {groups.map((g) => (
                      <MenuItem key={g.id} id={g.id} className={cx(item, g.id === groupId && 'text-brand-secondary')}>
                        <GroupIcon name={g.name} color={g.color} className="size-4 text-sm" />
                        {groupLabel(g.name)}
                      </MenuItem>
                    ))}
                    {groupId && (
                      <MenuItem id="none" className={item}>
                        No group
                      </MenuItem>
                    )}
                  </Menu>
                </Popover>
              </SubmenuTrigger>
            )}
            <Separator className="my-1 h-px bg-border-secondary" />
            <MenuItem id="delete" className={cx(item, 'text-error-primary')}>
              <Trash01 aria-hidden="true" className="size-4 shrink-0 text-fg-error-primary" />
              Delete
            </MenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>

      {dialog === 'rename' && <RenameChat chat={chat} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="Delete chat?"
          body={<>“{title}” will be deleted. This can’t be undone.</>}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const r = await send('/api/chats', 'DELETE', { id: chat.id }).catch(() => null)
            if (!r?.ok) return 'Could not delete it. Try again.'
            setDialog(null)
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full load starts a fresh session
            if (new URLSearchParams(window.location.search).get('chat') === chat.id) window.location.href = '/'
            else announce()
            return null
          }}
        />
      )}
    </>
  )
}
