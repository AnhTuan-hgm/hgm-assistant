import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { agentOf } from './agents.mjs'
import { brainForChat, busyAgents, busyChat, createBrain, getBrain } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { listGroups } from './groups.mjs'
import { uploadPath } from './media.mjs'
import { pausedUntil } from './pause.mjs'
import { roomOf } from './rooms.mjs'
import { TZ, dataPath } from './settings.mjs'
import { isStopped } from './stop.mjs'
import { holds, myTodo } from './todo.mjs'

/**
 * His queue for each agent (AnhTuan's Loom, 2026-10-29: "a queue box under Leo's chat ... take one at a time"): messages,
 * Loom links and files he drops under an agent's chat on the AI page while they are busy, numbered, in the order he drags
 * them into. Once the agent is idle the loop (lib/loop.mjs, every tick) sends the top item as a turn in the chat it was
 * dropped under, one at a time, on the same terms as their own work (lib/work.mjs): not while the team is paused
 * (lib/pause.mjs) or a card of theirs from the last 12 hours waits for his tap (lib/todo.mjs holds), and its reply
 * unspoken, as for any turn nobody typed (lib/quiet.mjs). Kept on disk, so a restart keeps it. An item can carry a time
 * he set (`when`, his Schedule on the agent's page, 2026-11-09): it waits for it, and the first item that is due goes
 * first.
 */
const file = () => process.env.QUEUE_FILE ?? dataPath('queue.json')
const MAX_ITEMS = 50
const MAX_TEXT = 20_000

/** Every agent's queue, top first; {} before he queues anything. */
export function readQueue() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return kept && typeof kept === 'object' ? kept : {}
  } catch {
    return {}
  }
}

/** One agent's queue, top first. */
export function queueOf(agent) {
  const items = readQueue()[agent]
  return Array.isArray(items) ? items : []
}

function save(all) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

function put(agent, items) {
  if (!agentOf(agent)) throw new Error('unknown agent')
  save({ ...readQueue(), [agent]: items })
  return items
}

/**
 * His drop: `text`, `files` uploaded through app/api/upload ({ id, name }; each must exist, so an item cannot point the
 * brain anywhere else) and `chat`, the chat it was dropped under. Goes to the bottom; answers the agent's queue.
 */
export function addToQueue(agent, { text = '', files = [], chat = '', when = '' } = {}, now = Date.now()) {
  if (typeof text !== 'string' || text.length > MAX_TEXT) throw new Error(`text: up to ${MAX_TEXT} characters`)
  if (!Array.isArray(files) || files.length > 10) throw new Error('files: up to 10')
  const known = files.every((f) => {
    const at = uploadPath(f?.id)
    return at !== null && fs.existsSync(at)
  })
  if (!known) throw new Error('unknown attachment')
  if (!text.trim() && !files.length) throw new Error('empty')
  // a time he set for it (AnhTuan's Loom, 2026-11-09: "he do a work at 5:30 ... as long as my laptop is open"): due then,
  // not before; within 60 days, and not one already past
  const at = when ? Date.parse(when) : NaN
  if (when && (typeof when !== 'string' || Number.isNaN(at) || at < now - 60_000 || at > now + 60 * 86400_000)) throw new Error('when: a time in the next 60 days')
  const items = queueOf(agent)
  if (items.length >= MAX_ITEMS) throw new Error(`the queue holds ${MAX_ITEMS}`)
  const item = {
    id: crypto.randomUUID(),
    // a file alone still needs words: the You line the chat shows for a turn nobody typed, and its title
    text: text.trim() || 'See what I attached.',
    files: files.map((f) => ({ id: f.id, name: typeof f.name === 'string' ? f.name.slice(0, 200) : '' })),
    chat: typeof chat === 'string' ? chat.slice(0, 100) : '',
    at: new Date(now).toISOString(),
    ...(when && { when: new Date(at).toISOString() }),
  }
  return put(agent, [...items, item])
}

/** His cross on an item. */
export function removeFromQueue(agent, id) {
  return put(agent, queueOf(agent).filter((x) => x.id !== id))
}

/** His drag: the items in the order of `ids`; one taken or added meanwhile keeps its place after them. */
export function orderQueue(agent, ids) {
  if (!Array.isArray(ids)) throw new Error('ids: a list')
  const items = queueOf(agent)
  const at = (x) => (ids.includes(x.id) ? ids.indexOf(x.id) : ids.length)
  return put(agent, [...items].sort((a, b) => at(a) - at(b)))
}

/** The item an agent takes next: the first with no time set or whose time has come; null while all wait for theirs. */
export const dueItem = (items, now = Date.now()) => items.find((x) => !x.when || Date.parse(x.when) <= now) ?? null

const clock = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' })

/**
 * The brain an item runs in: the chat it was dropped under when that is still theirs, else their latest chat (a new one
 * he had open is saved by the time they are idle; never a meeting room they chair, lib/rooms.mjs), else a new chat in the
 * AI group.
 */
export function queueBrain(agent, chatId) {
  const latest = listChats().find((c) => c.agent === agent && !roomOf(c.id))
  const saved = [getChat(chatId), getChat(latest?.id)].find((c) => c?.agent === agent)
  if (saved) return brainForChat(saved.id) ?? getBrain(createBrain(saved).session)
  const ai = listGroups().find((g) => /\bai\b/i.test(g.name.replace(/_/g, ' ')))
  return getBrain(createBrain(null, agent, ai?.id ?? '').session)
}

// What the loop's looks leave for the Queue box and the log: when it last looked (0: not since the server started) and
// the reason last logged for each agent, so a reason is logged once per change. On globalThis, like the loop's own state.
const q = (globalThis.__hgmQueue ??= { looked: 0, said: {} })
const VERB = { fix: 'Run', push: 'Push live' } // any other card is a Chat draft: Send

/** A chat named for the line: its title, with whose it is when it is not the agent's own (a handoff in Sophia's). */
function chatName(chat, agent) {
  if (!chat?.title) return 'another chat'
  const owner = chat.agent !== agent && agentOf(chat.agent)
  return `${owner ? `${owner.name}'s chat ` : ''}"${chat.title}"`
}

/**
 * Why each agent's top item has not started, one plain line for the Queue box under it (AnhTuan, 2026-10-30), for each
 * agent with something queued: the checks takeQueue makes, in its order; '' for one who takes it at the next look.
 */
export function queueHolds({ all = readQueue(), busy = busyAgents(), now = Date.now() } = {}) {
  const agents = Object.keys(all).filter((a) => agentOf(a) && Array.isArray(all[a]) && all[a].length)
  if (!agents.length) return {}
  const paused = pausedUntil(now)
  const cards = myTodo(now).filter((i) => holds(i, now))
  return Object.fromEntries(
    agents.map((agent) => {
      const name = agentOf(agent).name
      const card = cards.find((i) => i.agent === agent)
      const due = dueItem(all[agent], now)
      const next = all[agent].filter((x) => x.when).sort((a, b) => a.when.localeCompare(b.when))[0]
      let why = ''
      if (!due) why = `Set for ${clock(next.when)}.`
      else if (!q.looked) why = `The loop has not run since the server started${process.env.LOOP === 'off' ? ' (LOOP=off)' : ''}.`
      else if (paused) why = 'The team is paused.'
      else if (busy.has(agent)) why = `${name} is busy in ${chatName(busyChat(agent), agent)}.`
      else if (card) why = `A card of ${name}'s waits for your ${VERB[card.proposal.kind] ?? 'Send'} in ${chatName(getChat(card.chat), agent)}.`
      return [agent, why]
    }),
  )
}

/**
 * One look at the queues: each agent with something queued who is not at work anywhere (lib/brain.mjs busyAgents) starts
 * their top item. Nothing while the team is paused or a card of theirs from the last 12 hours waits for his Run or Send
 * (queueHolds). Lines for the log: what started or failed, and why one waits each time that reason changes, as this runs
 * every tick.
 */
export function takeQueue({ brainFor = queueBrain, busy = busyAgents(), now = Date.now() } = {}) {
  q.looked = now
  const all = readQueue()
  const said = {}
  const lines = []
  for (const [agent, why] of Object.entries(queueHolds({ all, busy, now }))) {
    if (isStopped(agent)) continue // his Stop (lib/stop.mjs): what he queued waits for Start
    said[agent] = why
    if (why) {
      if (q.said[agent] !== why) lines.push(`${agent} waits: ${why}`)
      continue
    }
    const item = dueItem(all[agent], now)
    const brain = brainFor(agent, item.chat)
    if (brain.busy) continue
    try {
      brain.ask(item.text, { media: (item.files ?? []).map((f) => f.id), scheduled: true, why: item.when ? 'scheduled by you' : 'your Queue' })
    } catch (err) {
      lines.push(`${agent}: ${err.message}`)
      continue
    }
    all[agent] = all[agent].filter((x) => x.id !== item.id)
    lines.push(`${agent}: ${item.when ? 'scheduled' : 'queue'} item started`)
  }
  q.said = said
  if (lines.some((l) => l.endsWith('started'))) save(all)
  return lines
}
