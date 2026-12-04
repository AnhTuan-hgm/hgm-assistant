import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { agentOf, todoAsk } from './agents.mjs'
import { brainForChat, busyAgents, busyChat, createBrain, getBrain } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { listGroups } from './groups.mjs'
import { uploadPath } from './media.mjs'
import { pausedUntil } from './pause.mjs'
import { MAX_TODOS, PR_LINK, fixTitle } from './proposal.mjs'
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
 *
 * A sent item, the loop's or one he sent himself with its drag or arrow (queueSent), stays here in progress (`sent`: its
 * chat, the time of its line there, and `card`, the code change card its turn made) until its work ends (settleQueue): it
 * goes once the turn ends with a reply or card and that card's job, if any, ends with a PR; it comes back to the top, its
 * files with it and one line saying when and why (`back`), when the turn fails or a restart cuts it off, or the job stops,
 * is cut off or ends without a PR (AnhTuan's Loom in Olivia's chat, 2026-12-01: "if no action from an agent, it should go
 * back to the queue"). The loop sends one that came back once more; back a second time, it stays for him, `held`.
 *
 * It is the agent's To-do list, by that name everywhere he sees it (AnhTuan's Loom "Thêm To-Do List cho Lucas",
 * 2026-12-04): their To-do tab shows it whole and their Conversation tab beside the chat. Each item is High or Low
 * (`priority`; his drops and items with none are High, his tap on its pill flips it), kept High before Low and in his drag
 * order within each (ordered, on every save). The agent adds to it too (addTodos): a todo block in a reply to his own
 * message in their chat, or in the chat one of his calls went to, puts its items on it marked `by` them, and the loop
 * sends those as theirs (lib/agents.mjs todoAsk), not as his words. A call's handover to chat puts his request on it
 * already in progress there (queueHandover).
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

/** High before Low, each in the order they had: a Low item is one marked so, anything else is High. */
const isLow = (x) => x.priority === 'low'
export const ordered = (items) => [...items.filter((x) => !isLow(x)), ...items.filter(isLow)]

/** Every agent's list as saved, each High before Low (ordered), so whatever reads it next takes them in that order. */
function save(all) {
  const kept = Object.fromEntries(Object.entries(all).map(([a, items]) => [a, Array.isArray(items) ? ordered(items) : items]))
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(kept, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file())
  return kept
}

function put(agent, items) {
  if (!agentOf(agent)) throw new Error('unknown agent')
  return save({ ...readQueue(), [agent]: items })[agent]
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

/** Words as compared for a copy of an item: case, spaces and end marks aside. */
const same = (text) => String(text).toLowerCase().replace(/[\s.!?…]+/g, ' ').trim()

/**
 * What an agent put on their own To-do from a todo block (lib/proposal.mjs takeNeeds, `{ priority, text }` each), in a
 * reply to his own words in their chat `chat`, the chat a call of his continues in among them (lib/brain.mjs): at most
 * MAX_TODOS, at the bottom of their High or Low, marked `by` them. One with the words of an item already on it (waiting,
 * in progress or held) or of one before it in the block is left out, and none goes past MAX_ITEMS. How many went on.
 */
export function addTodos(agent, todos, { chat = '' } = {}, now = Date.now()) {
  if (!agentOf(agent) || !Array.isArray(todos)) return 0
  const items = queueOf(agent)
  const have = new Set(items.map((x) => same(x.text)))
  const fresh = []
  for (const t of todos.slice(0, MAX_TODOS)) {
    const text = String(t?.text ?? '').trim().slice(0, 300)
    if (!text || have.has(same(text)) || items.length + fresh.length >= MAX_ITEMS) continue
    have.add(same(text))
    fresh.push({ id: crypto.randomUUID(), text, files: [], chat: typeof chat === 'string' ? chat.slice(0, 100) : '', at: new Date(now).toISOString(), by: agent, priority: t.priority === 'low' ? 'low' : 'high' })
  }
  if (fresh.length) put(agent, [...items, ...fresh])
  return fresh.length
}

/** His tap on an item's pill: High or Low. It moves to the bottom of the High ones or the top of the Low ones (ordered). */
export function setPriority(agent, id, priority) {
  if (priority !== 'high' && priority !== 'low') throw new Error('priority: high or low')
  return put(agent, queueOf(agent).map((x) => (x.id === id ? { ...x, priority } : x)))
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

/** An item the loop may still send: not in progress, and not one that came back twice and waits for him (`held`). */
export const inLine = (x) => !x.sent && !x.held

/** The item an agent takes next: the first in line with no time set or whose time has come; null while none is due. */
export const dueItem = (items, now = Date.now()) => items.find((x) => inLine(x) && (!x.when || Date.parse(x.when) <= now)) ?? null

const clock = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' })

/** Where an item just sent runs: its chat, and the time the brain stamped on its line there as it took it (Brain.ask). */
const sentIn = (brain) => ({ chat: brain.chat?.id ?? '', at: brain.chat?.turns.findLast((t) => t.role === 'you')?.at ?? '' })

/**
 * His own drag or arrow on an item (app/page.tsx sendQueued, through app/api/say): it went as his message in `brain`'s chat,
 * so it stays in progress there by the same rule as one the loop sends. Answers the agent's queue.
 */
export function queueSent(agent, id, brain) {
  const items = queueOf(agent)
  if (!brain?.chat || !items.some((x) => x.id === id)) return items
  return put(agent, items.map((x) => (x.id === id ? { ...x, sent: sentIn(brain) } : x)))
}

/**
 * A call's handover to chat (lib/call.mjs deferCall): his spoken request goes on the agent's To-do, High and already in
 * progress in `brain`'s chat, which it was just asked in, so settleQueue tracks it as any item sent: it leaves once
 * answered, and comes back to the top if that turn fails (AnhTuan in Olivia's chat, 2026-12-04).
 */
export function queueHandover(agent, text, brain) {
  const words = String(text ?? '').trim().slice(0, MAX_TEXT)
  if (!brain?.chat || !words) return
  put(agent, [...queueOf(agent), { id: crypto.randomUUID(), text: words, files: [], chat: brain.chat.id, at: new Date().toISOString(), priority: 'high', sent: sentIn(brain) }])
}

const CARD_MS = 3 * 24 * 3600_000 // a card not run stays on his to-do for 3 days (lib/todo.mjs)

/**
 * How a sent item's work stands: null while under way, '' once done, else why it came back. Its turn's code change card,
 * once there is one, is tied to it here (`sent.card`), and from then on that card's job decides.
 */
function outcome(sent, name, now) {
  const brain = brainForChat(sent.chat)
  const chat = brain?.chat ?? getChat(sent.chat)
  if (!chat) return 'its chat is gone'
  const turns = chat.turns ?? []
  if (!sent.card) {
    if (brain?.busy) return null
    const at = turns.findIndex((t) => t.role === 'you' && t.at === sent.at)
    // a turn's line reaches the saved chat when the turn ends (Brain.#save): missing, the server stopped mid-turn
    if (at < 0) return `the screen restarted before ${name} answered`
    // its turns run to his next line in that chat
    const next = turns.findIndex((t, j) => j > at && t.role === 'you')
    const mine = turns.slice(at + 1, next < 0 ? undefined : next)
    const card = mine.findLast((t) => t.proposal?.kind === 'fix')?.proposal
    if (!card) {
      const failed = mine.find((t) => t.failed)?.failed // a turn that ended in an error (Brain.#save)
      if (failed) return `${name}'s turn ${failed === 'Stopped.' ? 'was stopped' : `failed (${failed})`}`
      return mine.some((t) => t.role === 'assistant' && (t.text?.trim() || t.proposal)) ? '' : `${name} gave no answer`
    }
    sent.card = card.id
  }
  const i = turns.findIndex((t) => t.proposal?.id === sent.card)
  const card = turns[i]?.proposal
  if (!card) return 'its code change card is gone'
  // not run yet, it is his to tap; cancelled, replaced by a newer card or off his to-do without a run, nothing is left to wait for
  if (!card.ran) return card.cancelled || card.replaced || !(now - Date.parse(turns[i].at) < CARD_MS) ? '' : null
  if ([brain?.fix, brain?.waiting].some((p) => p?.id === card.id)) return null
  const change = `the code change for ${card.repo}`
  if (!card.done) return `the screen restarted while ${change} ran`
  // its job's turns run to the chat's next code change card, its Push live card among them (as in lib/work.mjs)
  const next = turns.findIndex((t, j) => j > i && t.proposal?.kind === 'fix')
  const after = turns.slice(i + 1, next < 0 ? undefined : next)
  const end = after.find((t) => t.job)
  if (end?.job !== 'done') return `${change} stopped`
  return after.find((t) => t.proposal?.kind === 'push')?.proposal.pr || PR_LINK.test(end.text ?? '') ? '' : `${change} ended without a PR`
}

/**
 * Every sent item whose work has ended (outcome): done, it leaves the queue; failed, it goes back to the top of its
 * agent's queue with `back`, when and why, and one more try; back a second time it is `held` for him, and the loop leaves
 * it (inLine). Lines for the log.
 */
export function settleQueue(now = Date.now()) {
  const all = readQueue()
  const lines = []
  let changed = false
  for (const [agent, items] of Object.entries(all)) {
    const name = agentOf(agent)?.name
    if (!name || !Array.isArray(items)) continue
    for (const x of items.filter((i) => i.sent)) {
      const card = x.sent.card
      const why = outcome(x.sent, name, now)
      if (x.sent.card !== card) changed = true // its turn made a code change card: tied to it now
      if (why === null) continue
      changed = true
      const rest = all[agent].filter((i) => i.id !== x.id)
      if (!why) {
        all[agent] = rest
        lines.push(`${agent}: queue item done`)
        continue
      }
      const back = { ...x, back: `Came back ${clock(new Date(now).toISOString())}: ${why}.`, tries: (x.tries ?? 0) + 1 }
      delete back.sent
      delete back.when // due now
      if (back.tries > 1) back.held = true
      all[agent] = [back, ...rest]
      lines.push(`${agent}: queue item came back, ${why}${back.held ? '; it waits for AnhTuan' : ''}`)
    }
  }
  if (changed) save(all)
  return lines
}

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
  const agents = Object.keys(all).filter((a) => agentOf(a) && Array.isArray(all[a]) && all[a].some((x) => !x.sent))
  if (!agents.length) return {}
  const paused = pausedUntil(now)
  const cards = myTodo(now).filter((i) => holds(i, now))
  return Object.fromEntries(
    agents.map((agent) => {
      const name = agentOf(agent).name
      const card = cards.find((i) => i.agent === agent)
      const line = all[agent].filter(inLine)
      const due = dueItem(line, now)
      const next = line.filter((x) => x.when).sort((a, b) => a.when.localeCompare(b.when))[0]
      let why = ''
      if (!line.length) why = 'What is left came back twice and waits for you: send it yourself or take it off.'
      else if (!due) why = `Set for ${clock(next.when)}.`
      else if (!q.looked) why = `The loop has not run since the server started${process.env.LOOP === 'off' ? ' (LOOP=off)' : ''}.`
      else if (paused) why = 'The team is paused.'
      else if (busy.has(agent)) why = `${name} is busy in ${chatName(busyChat(agent), agent)}.`
      else if (card) why = `A card of ${name}'s waits for your ${VERB[card.proposal.kind] ?? 'Send'} in ${chatName(getChat(card.chat), agent)}.`
      return [agent, why]
    }),
  )
}

/**
 * One look at the queues: first what the items sent before came to (settleQueue), then each agent with something queued
 * who is not at work anywhere (lib/brain.mjs busyAgents) starts their top item, which stays in progress. Nothing while the
 * team is paused or a card of theirs from the last 12 hours waits for his Run or Send (queueHolds). Lines for the log:
 * what started, came back or failed, and why one waits each time that reason changes, as this runs every tick.
 */
export function takeQueue({ brainFor = queueBrain, busy = busyAgents(), now = Date.now() } = {}) {
  q.looked = now
  const lines = settleQueue(now)
  const all = readQueue()
  const said = {}
  let started = false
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
    // one the agent added goes as theirs, with when they added it (lib/agents.mjs todoAsk), not as his words
    const ask = item.by ? todoAsk(item.at, item.text) : item.text
    try {
      brain.ask(ask, { media: (item.files ?? []).map((f) => f.id), scheduled: true, what: fixTitle(item.text), why: item.when ? 'scheduled by you' : 'their To-do list' })
    } catch (err) {
      lines.push(`${agent}: ${err.message}`)
      continue
    }
    all[agent] = all[agent].map((x) => (x.id === item.id ? { ...x, sent: sentIn(brain) } : x))
    started = true
    lines.push(`${agent}: ${item.when ? 'scheduled' : 'queue'} item started${item.back ? ' again' : ''}`)
  }
  q.said = said
  if (started) save(all)
  return lines
}
