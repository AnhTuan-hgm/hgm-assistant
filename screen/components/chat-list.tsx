'use client'

import { MessageSquare01 } from '@untitledui/icons'
import { ChatMenu } from '@/components/chat-menu'
import { GroupIcon, groupLabel } from '@/components/group-icon'
import { agoText, useT } from '@/lib/i18n'
import { placeChat, type ChatItem, type Group } from '@/lib/use-library'

/**
 * Chats as a Figma-style list: title, group (on Recents), how long ago. A row opens its chat with a full page load
 * (the conversation page starts its session on load). Rows can be dragged onto a group in the sidebar. On a group's
 * page (`groupId`) the list is that group's own order, and each menu can move its chat up or down in it.
 */
export function ChatList({ chats, groups, showGroup = false, groupId }: { chats: ChatItem[]; groups: Group[]; showGroup?: boolean; groupId?: string }) {
  const { lang, t } = useT()
  return (
    <ul className="flex flex-col">
      {chats.map((c, i) => {
        const g = groups.find((x) => x.chatIds.includes(c.id))
        return (
          <li key={c.id} className="group/row relative" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', c.id)}>
            <a
              href={`/?chat=${c.id}`}
              className="flex h-11 items-center gap-3 rounded-md px-3 pr-12 outline-focus-ring transition duration-100 ease-linear hover:bg-primary_hover focus-visible:outline-2"
            >
              <MessageSquare01 aria-hidden="true" className="size-4 shrink-0 text-secondary" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-primary">{c.title || t('Untitled', 'Chưa đặt tên')}</span>
              {showGroup && g && (
                <span className="hidden max-w-48 shrink-0 items-center gap-1.5 text-xs text-tertiary md:flex">
                  <GroupIcon name={g.name} color={g.color} className="size-4 text-sm" />
                  <span className="truncate">{groupLabel(g.name)}</span>
                </span>
              )}
              <span className="w-24 shrink-0 text-right text-xs text-tertiary">{agoText(c.updatedAt, lang)}</span>
            </a>
            <ChatMenu
              chat={c}
              groups={groups}
              className="absolute top-1/2 right-2 -translate-y-1/2 lg:opacity-0 lg:group-hover/row:opacity-100 lg:focus-visible:opacity-100"
              onMoveUp={groupId && i > 0 ? () => placeChat(c.id, groupId, chats[i - 1].id) : undefined}
              onMoveDown={groupId && i < chats.length - 1 ? () => placeChat(c.id, groupId, chats[i + 1].id, true) : undefined}
            />
          </li>
        )
      })}
    </ul>
  )
}
