import { AGENTS } from './agents.mjs'
import { brainForChat, busyAgents, doingOf } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { emmaInbox } from './emma.mjs'
import { queueHolds, queueOf } from './queue.mjs'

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
  return p && end && at === turns.length - 1 && !p.ran && !p.cancelled && !p.refused && !p.replaced ? 'needs' : ''
}

/**
 * What each AI team agent has for him, for the dots on the AI page (AnhTuan's Loom, 2026-10-28, "Using Color Icons
 * for Status Reviews"): `review` cards waiting for his tap (a fix card not run, a Chat draft not sent), `waiting`
 * messages Emma found that are his to answer, `latest` when the agent last finished a reply, `busy` whether one is at
 * work now, `queued` how many items wait in his queue for them (lib/queue.mjs) and `why` the top one has not started
 * (queueHolds). The page turns these into red, yellow, green and blue. `chats`: each of their chats' state (workStatus) by id, for the lines in their History and Sophia's Team
 * reports; a chat with none is left out. `doing`: while busy, what they are at work on, why and since when, and the chat
 * it runs in (lib/brain.mjs doingOf; Emma's Chat check and Olivia's ideas run in no chat), for the hover on their face and
 * the Working now line on their page (AnhTuan's Loom, 2026-11-11: "I don't know what and why they are working").
 */
// A card counts while it is on a chat's last reply (nothing he wrote after it), for 3 days, and until he runs, sends, pushes
// or cancels it (app/api/card-cancel).
const RECENT_MS = 3 * 24 * 3600_000

export function agentStatus(now = Date.now()) {
  // `queued`: the items still waiting, not those in progress (lib/queue.mjs `sent`)
  const status = Object.fromEntries(AGENTS.map((a) => [a.id, { busy: false, review: 0, waiting: 0, latest: '', chats: {}, queued: queueOf(a.id).filter((x) => !x.sent).length, why: '', doing: null }]))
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
    if (p && !p.ran && !p.sent && !p.pushed && !p.cancelled && !p.refused && !p.replaced && now - Date.parse(chat.updatedAt) < RECENT_MS) s.review += 1
  }
  for (const id of busyAgents()) if (status[id]) Object.assign(status[id], { busy: true, doing: doingOf(id) })
  for (const [id, why] of Object.entries(queueHolds({ now }))) if (status[id]) status[id].why = why
  const inbox = emmaInbox()
  status.emma.waiting = inbox.items.filter((i) => i.owner === 'AnhTuan').length
  if (inbox.working) {
    status.emma.busy = true
    status.emma.doing ??= { what: 'Reading client and team Chat', why: "Emma's Chat check", since: inbox.since, chat: null }
  }
  const ideas = globalThis.__hgmIdeas // Olivia writing her portal ideas (lib/ideas.mjs)
  if (ideas?.running) {
    status.olivia.busy = true
    status.olivia.doing ??= { what: 'Writing new portal ideas', why: "Olivia's portal ideas", since: ideas.since ?? '', chat: null }
  }
  // an agent keeping their own links and notes current after his Refresh (lib/refresh.mjs)
  for (const [id, since] of Object.entries(globalThis.__hgmRefresh?.agents ?? {})) {
    if (!status[id]) continue
    status[id].busy = true
    status[id].doing ??= { what: 'Keeping their links and notes current', why: 'you tapped Refresh', since, chat: null }
  }
  return status
}
