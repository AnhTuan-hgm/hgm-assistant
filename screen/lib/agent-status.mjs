import { AGENTS } from './agents.mjs'
import { busyAgents } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { emmaInbox } from './emma.mjs'

/**
 * What each AI team agent has for him, for the dots on the AI page (AnhTuan's Loom, 2026-10-28, "Using Color Icons
 * for Status Reviews"): `review` cards waiting for his tap (a fix card not run, a Chat draft not sent), `waiting`
 * messages Emma found that are his to answer, `latest` when the agent last finished a reply, `busy` whether one is at
 * work now. The page turns these into red, yellow, green and blue.
 */
// ponytail: a card he cancelled is not saved as cancelled, so one counts only on a chat's last reply (nothing he wrote
// after it) and for 3 days; a saved "dismissed" mark would make it exact.
const RECENT_MS = 3 * 24 * 3600_000

export function agentStatus(now = Date.now()) {
  const status = Object.fromEntries(AGENTS.map((a) => [a.id, { busy: false, review: 0, waiting: 0, latest: '' }]))
  for (const item of listChats()) {
    const s = status[item.agent]
    if (!s) continue
    const chat = getChat(item.id)
    const last = chat?.turns.at(-1)
    if (last?.role !== 'assistant') continue
    if (chat.updatedAt > s.latest) s.latest = chat.updatedAt
    const p = last.proposal
    if (p && !p.ran && !p.sent && !p.pushed && now - Date.parse(chat.updatedAt) < RECENT_MS) s.review += 1
  }
  for (const id of busyAgents()) if (status[id]) status[id].busy = true
  const inbox = emmaInbox()
  status.emma.waiting = inbox.items.filter((i) => i.owner === 'AnhTuan').length
  if (inbox.working) status.emma.busy = true
  if (globalThis.__hgmIdeas?.running) status.olivia.busy = true // Olivia writing her portal ideas (lib/ideas.mjs)
  return status
}
