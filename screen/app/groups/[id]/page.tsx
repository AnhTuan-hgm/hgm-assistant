'use client'

import { useT } from '@/lib/i18n'
import { useParams, useRouter } from 'next/navigation'
import { Plus, Star01 } from '@untitledui/icons'
import { ChatList } from '@/components/chat-list'
import { AgentOrbit } from '@/components/agent-orbit'
import { GroupIcon, groupLabel, isAgents, isTeam } from '@/components/group-icon'
import { GroupMenu } from '@/components/group-menu'
import { TeamOrbit } from '@/components/team-orbit'
import { cx } from '@/lib/cx'
import { chatsOf, useLibrary } from '@/lib/use-library'

/**
 * One group's chats, newest first, like opening a Figma folder. Starts no brain: a row opens its chat. The TEAM group
 * shows the people orbit instead (components/team-orbit.tsx), and the AI group the AI team (components/agent-orbit.tsx);
 * their chats are reached from there and from Recents.
 */
export default function GroupPage() {
  const { t: ui } = useT()
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { chats, groups, loaded } = useLibrary()
  const group = groups.find((g) => g.id === id)

  if (loaded && !group) {
    return (
      <main className="flex min-h-0 min-w-0 flex-1 flex-col px-6 pt-8 md:px-10">
        <p className="text-sm text-tertiary">{ui("That group was not found. It may have been deleted.")}</p>
      </main>
    )
  }
  const inGroup = group ? chatsOf(group, chats) : [] // the group's own order, as in the sidebar
  const team = group && isTeam(groupLabel(group.name))
  const agents = group && isAgents(groupLabel(group.name)) // the AI team (components/agent-orbit.tsx)

  return (
    <main className={cx('flex min-h-0 min-w-0 flex-1 flex-col', !team && !agents && 'overflow-y-auto')}>
      {/* the AI page has no New chat here, each agent has its own; on a wide screen no header row at all, the tab row
          names it and the org chart takes the room (AnhTuan's Looms, 2026-10-30 and 2026-10-31); a phone keeps it */}
      {agents && group && <h1 className="sr-only max-lg:hidden">{groupLabel(group.name)}</h1>}
      <header className={cx('flex items-center gap-3 px-6 md:px-10', agents ? 'pt-4 pb-2 lg:hidden' : 'pt-8 pb-4')}>
        {group && (
          <>
            <GroupIcon name={group.name} color={group.color} className="size-7 text-2xl" />
            <h1 className="min-w-0 truncate text-display-xs font-semibold text-primary">{groupLabel(group.name)}</h1>
            {group.starred && <Star01 aria-label={ui("Starred")} className="size-5 shrink-0 text-fg-warning-primary" />}
            <GroupMenu group={group} onDeleted={() => router.push('/recents')} />
            {!agents && (
              <a
                href={`/?group=${group.id}`}
                className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
              >
                <Plus aria-hidden="true" className="size-4" />
                {ui("New chat")}
              </a>
            )}
          </>
        )}
      </header>
      {agents ? (
        <AgentOrbit group={group} chats={inGroup} loaded={loaded} />
      ) : team ? (
        <TeamOrbit group={group} chats={inGroup} />
      ) : (
        <div className="px-3 pb-10 md:px-7">
          {!loaded ? (
            <p className="px-3 text-sm text-tertiary">{ui("Loading…")}</p>
          ) : inGroup.length === 0 ? (
            <p className="px-3 text-sm text-tertiary">
              {ui("No chats here yet. Start one with New chat, use a chat's ⋯ menu to move it in, or drag it onto this group in the sidebar.")}
            </p>
          ) : (
            <ChatList chats={inGroup} groups={groups} groupId={group?.id} />
          )}
        </div>
      )}
    </main>
  )
}
