import { AGENTS } from './agents.mjs'
import { brainForChat, busyAgents, busyNow } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { emmaInbox } from './emma.mjs'
import { chatName, queueHolds, queueOf } from './queue.mjs'
import { roomOf } from './rooms.mjs'

/**
 * Where one line's work stands, for its status on the AI page (AnhTuan's Loom, 2026-10-28, "Drag and Drop To-Do List
 * Confusion": "I don't know he finishes or not"), from the turns that are its work: `working` the agent is at it now,
 * `done` its PR merged or its draft sent, `needs` its card waits for his Run or Send or its PR for Push live (only on
 * the chat's last reply, as for the dots), '' none of these. `end`: the turns run to the chat's end, where a busy brain
 * is at work on them.
 */
export function workStatus(turns, { busy = false, end = true } = {}) {
  if (busy && end) return 'working'
  const at = turns.findLastIndex((t) => t.proposal)
  const p = turns[at]?.proposal
  if (p?.pushed || p?.sent || p?.result?.ok) return 'done'
  return p && end && at === turns.length - 1 && !p.ran && !p.cancelled && !p.refused ? 'needs' : ''
}

/**
 * What each AI team agent has for him, for the dots on the AI page (AnhTuan's Loom, 2026-10-28, "Using Color Icons
 * for Status Reviews"): `review` cards waiting for his tap (a fix card not run, a Chat draft not sent), `waiting`
 * messages Emma found that are his to answer, `latest` when the agent last finished a reply, `busy` whether one is at
 * work now, `queued` how many items wait in his queue for them (lib/queue.mjs) and `why` the top one has not started
 * (queueHolds). The page turns these into red, yellow, green and blue. `chats`: each of their chats' state (workStatus) by id, for the lines in their History and Sophia's Team
 * reports; a chat with none is left out.
 */
// A card counts while it is on a chat's last reply (nothing he wrote after it), for 3 days, and until he runs, sends, pushes
// or cancels it (app/api/card-cancel).
const RECENT_MS = 3 * 24 * 3600_000

/**
 * Where an agent is at work, as the Working now line names it: a meeting room, their own Work chat, or the chat a handoff
 * is answered in (named as the Queue box names a chat).
 */
function placeOf(agent, chat) {
  const room = roomOf(chat?.id)
  if (room) return `In the ${room.name} room`
  if (chat?.agent === agent && chat.title === 'Work') return 'In their Work chat'
  return `In ${chatName(chat, agent)}`
}

/**
 * What each agent is at work on now (AnhTuan's Loom, 2026-11-03: Mike showed busy on the AI page while his work table said
 * "Nothing on Mike's list right now"): `now` is { place, ask, since, chat } for a busy agent, else null. Emma's read and
 * Olivia's ideas run are not in a chat, so their place is what they do, with no ask and no chat to open.
 */
export function agentStatus(now = Date.now()) {
  const status = Object.fromEntries(AGENTS.map((a) => [a.id, { busy: false, review: 0, waiting: 0, latest: '', chats: {}, queued: queueOf(a.id).length, why: '', now: null }]))
  for (const item of listChats()) {
    const s = status[item.agent]
    if (!s) continue
    const chat = getChat(item.id)
    const state = workStatus(chat?.turns ?? [], { busy: Boolean(brainForChat(item.id)?.busy) })
    if (state && !(state === 'needs' && now - Date.parse(item.updatedAt) >= RECENT_MS)) s.chats[item.id] = state
    const last = chat?.turns.at(-1)
    if (last?.role !== 'assistant') continue
    if (chat.updatedAt > s.latest) s.latest = chat.updatedAt
    const p = last.proposal
    if (p && !p.ran && !p.sent && !p.pushed && !p.cancelled && !p.refused && now - Date.parse(chat.updatedAt) < RECENT_MS) s.review += 1
  }
  for (const id of busyAgents()) {
    if (!status[id]) continue
    status[id].busy = true
    const b = busyNow(id)
    if (b) status[id].now = { place: placeOf(id, b.chat), ask: b.ask, since: b.since, chat: b.chat?.id ?? '' }
  }
  for (const [id, why] of Object.entries(queueHolds({ now }))) if (status[id]) status[id].why = why
  const inbox = emmaInbox()
  status.emma.waiting = inbox.items.filter((i) => i.owner === 'AnhTuan').length
  if (inbox.working) status.emma.busy = true
  if (inbox.working) status.emma.now = { place: 'Reading client and team Chat', ask: '', since: inbox.since, chat: '' }
  if (globalThis.__hgmIdeas?.running) { // Olivia writing her portal ideas (lib/ideas.mjs)
    status.olivia.busy = true
    status.olivia.now = { place: 'Writing portal ideas', ask: '', since: globalThis.__hgmIdeas.since ?? '', chat: '' }
  }
  return status
}
