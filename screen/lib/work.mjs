import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { workStatus } from './agent-status.mjs'
import { agentOf, devFor, emmaAsk, emmaKey, inOrder, taskAsk, taskOwner } from './agents.mjs'
import { groupTasks, myTasks, torontoDay } from './asana.mjs'
import { brainForChat, createBrain, getBrain } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { dismissedKeys } from './dismissed.mjs'
import { emmaInbox } from './emma.mjs'
import { listGroups } from './groups.mjs'
import { IDEAS_DEV, approvedIdeas, ideaAsk, ideaKey, takeIdea } from './ideas.mjs'
import { orderOf } from './order.mjs'
import { pausedUntil } from './pause.mjs'
import { myTodo } from './todo.mjs'

/**
 * The team works its own to-do without being asked (AnhTuan's Loom, 2026-10-28: "Leo has a to-do list, but he didn't
 * proactively take action ... everybody is proactive to find a job and get it done"), like Sophia runs the daily loop.
 * Around the clock, every 5 minutes of the working day and every 15 otherwise (lib/loop.mjs workSlotAt), an idle Leo
 * or Lucas takes the next of his Asana web
 * tasks that is theirs (lib/agents.mjs taskOwner), and an idle Emma the next Chat item she listed that is not just for
 * the team, one at a time, in a chat of their own titled "Work" in the AI group. They go as far as the Write policy lets them: a fix card or a draft he
 * taps; nothing is sent, run or merged without him. A finished turn reports to Sophia like any other (lib/reports.mjs).
 */
const file = () => process.env.WORK_FILE ?? path.join(os.homedir(), '.hgm-screen', 'work.json')
export const WORKERS = ['leo', 'lucas', 'emma']
// ponytail: an item is taken again a week after it was last tried; marking it done would be exact.
const AGAIN_MS = 7 * 24 * 3600_000

function read() {
  try {
    return JSON.parse(fs.readFileSync(file(), 'utf8'))
  } catch {
    return {}
  }
}

function save(state) {
  fs.mkdirSync(path.dirname(file()), { recursive: true })
  const tmp = `${file()}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2))
  fs.renameSync(tmp, file())
}

/**
 * The next item on an agent's own list not tried in the last week, and what they are asked; null when none. `order` is
 * the order he dragged their lines into (lib/order.mjs): the top one comes first. Leo's list also has the portal ideas
 * he approved and Leo has not taken yet (lib/ideas.mjs), which Approve put at the top.
 */
export function pickWork(agent, { tasks = [], inbox = [], ideas = [], tried = {}, gone = new Set(), order = [], now = Date.now() }) {
  // not tried this week, and not put away by him (lib/dismissed.mjs)
  const fresh = (key) => !gone.has(key) && (!tried[key] || now - Date.parse(tried[key]) >= AGAIN_MS)
  if (agent === 'emma') {
    const item = inOrder(inbox, order, emmaKey).find((i) => i.owner !== 'team' && fresh(emmaKey(i)))
    return item ? { key: emmaKey(item), ask: emmaAsk(item) } : null
  }
  const own = [
    ...(agent === IDEAS_DEV ? ideas.filter((i) => !i.taken).map((i) => ({ key: ideaKey(i.title), ask: ideaAsk(i), idea: i.title })) : []),
    ...tasks.filter((t) => taskOwner(t) === agent).map((t) => ({ key: `asana:${t.gid}`, ask: taskAsk(t) })),
  ]
  return inOrder(own, order).find((x) => fresh(x.key)) ?? null
}

const RECENT_MS = 3 * 24 * 3600_000 // like his to-do (lib/todo.mjs)
const DAY_MS = 24 * 3600_000

/**
 * What is on Lucas's or Leo's plate besides his Asana list, for their to-do on the AI page (AnhTuan's Looms, 2026-10-28:
 * "send to Leo, but on the Leo to-do list I haven't seen it" and "if I click on the CRM task, I should know what he did"):
 * code changes for their repos proposed in any chat in the last 3 days (lib/agents.mjs devFor), waiting for his Run or
 * started; Emma's items for them; and when each Asana task was last worked on in their Work chat. Each line's `status`
 * (lib/agent-status.mjs workStatus): a code change's from its card on, an item's from its turn in their Work chat on.
 */
export function agentJobs(agent, now = Date.now()) {
  const name = agentOf(agent)?.name ?? ''
  const handed = []
  for (const item of listChats()) {
    if (now - Date.parse(item.updatedAt) > RECENT_MS) break // newest first
    const chat = getChat(item.id)
    const turns = chat?.turns ?? []
    const last = turns.findLastIndex((t) => t.role === 'assistant')
    const busy = Boolean(brainForChat(item.id)?.busy)
    for (const [i, t] of turns.entries()) {
      const p = t.proposal
      if (!p?.repo || devFor(p.repo) !== name) continue
      // a card not run is still his only on the chat's last reply (a later one replaced it, as in lib/todo.mjs); one he
      // ran shows for a day
      if (p.ran ? now - Date.parse(p.ran) > DAY_MS : i !== last) continue
      const from = agentOf(chat.agent)?.name ?? (chat.title || 'a chat')
      // its work runs to the chat's next code change: the job, then its PR's Push live card
      const next = turns.findIndex((x, j) => j > i && x.proposal?.kind === 'fix')
      const end = next < 0 ? turns.length : next
      const status = workStatus(turns.slice(i, end), { busy, end: end === turns.length })
      handed.push({ key: `${chat.id}-${i}`, kind: 'fix', title: `Code change in ${p.repo}`, sub: p.ask, at: p.ran || chat.updatedAt, ran: p.ran || '', from, chat: chat.id, status })
    }
  }
  for (const x of emmaInbox().items) {
    if (x.owner !== name) continue
    const sub = `${x.what}${x.next ? ` Next: ${x.next}` : ''}`
    const ask = `Emma flagged this for you: ${x.from || 'someone'} in ${x.where || x.space} (${x.space}): ${sub} Read it and work it: find the code it touches and say what you would change; if it is a code change, propose it as a fix card.`
    handed.push({ key: emmaKey(x), kind: 'emma', title: [x.from, x.where].filter(Boolean).join(' · ') || 'From Emma', sub, at: x.when, from: 'Emma', ask })
  }
  const state = read()
  const worked = Object.fromEntries(
    Object.entries(state.tried ?? {})
      .filter(([key]) => key.startsWith('asana:'))
      .map(([key, at]) => [key.slice(6), at]),
  )
  // each item they took on their own, from its turn in their Work chat to the next item's (startWork keeps where)
  const workChat = state.chats?.[agent] ?? ''
  const live = brainForChat(workChat)
  const turns = (live?.chat ?? getChat(workChat))?.turns ?? []
  const starts = Object.entries(state.turns ?? {})
    .filter(([, w]) => w.chat === workChat)
    .sort((a, b) => a[1].turn - b[1].turn)
  const status = Object.fromEntries(
    starts.map(([key, w], n) => {
      const end = starts[n + 1]?.[1].turn ?? turns.length
      return [key, workStatus(turns.slice(w.turn, end), { busy: Boolean(live?.busy), end: end === turns.length })]
    }),
  )
  // the portal ideas he approved (lib/ideas.mjs); one Leo took opens his work on it
  if (agent === IDEAS_DEV) {
    for (const i of approvedIdeas(now)) {
      const key = ideaKey(i.title)
      handed.push({ key, kind: 'idea', title: i.title, sub: i.why, at: i.at, from: 'Olivia', ask: ideaAsk(i), status: status[key], ...(i.taken && workChat && { chat: workChat }) })
    }
  }
  const gone = dismissedKeys() // what he ticked or removed (lib/dismissed.mjs)
  return {
    handed: handed.filter((h) => !gone.has(h.key)).sort((a, b) => (b.at ?? '').localeCompare(a.at ?? '')),
    worked,
    workChat,
    status,
  }
}

/** An agent's Work chat: the live brain when a page has it open, else the saved chat resumed, else a new one. */
export function workBrain(agent, state) {
  state.chats ??= {}
  const saved = getChat(state.chats[agent])
  if (saved) return brainForChat(saved.id) ?? getBrain(createBrain(saved).session)
  const ai = listGroups().find((g) => /\bai\b/i.test(g.name.replace(/_/g, ' ')))
  const { session, chat } = createBrain(null, agent, ai?.id ?? '')
  const brain = getBrain(session)
  brain.chat.title = 'Work'
  state.chats[agent] = chat
  return brain
}

/**
 * One work slot: each agent with something to do and an idle Work chat starts one turn on it, unless the team is paused
 * (lib/pause.mjs) or a card of theirs still waits for his Run or Send (lib/todo.mjs), so their cards do not pile up on
 * him (his ask to Olivia, 2026-10-28). Lines for the log.
 */
export async function startWork({ brainFor = workBrain, tasks = null, inbox = null, ideas = null, now = Date.now() } = {}) {
  if (pausedUntil(now)) return ['paused']
  const state = read()
  state.tried ??= {}
  const lines = []
  if (!tasks) {
    try {
      const g = groupTasks(await myTasks(), torontoDay(new Date(now).toISOString()))
      tasks = [...g.overdue, ...g.today, ...g.upcoming, ...g.none] // late first, as on the AI page
    } catch (err) {
      tasks = []
      lines.push(`asana: ${err.message}`)
    }
  }
  inbox ??= emmaInbox().items
  ideas ??= approvedIdeas(now)
  const gone = dismissedKeys()
  const waiting = new Set(myTodo(now).filter((i) => i.card).map((i) => i.agent))
  state.turns ??= {}
  for (const agent of WORKERS) {
    const job = pickWork(agent, { tasks, inbox, ideas, tried: state.tried, gone, order: orderOf(agent), now })
    if (!job) continue
    if (waiting.has(agent)) {
      lines.push(`${agent}: a card waits for his tap, skipped`)
      continue
    }
    const brain = brainFor(agent, state)
    if (brain.busy) {
      lines.push(`${agent}: busy, skipped`)
      continue
    }
    try {
      const turn = brain.chat?.turns.length // where its work starts in the Work chat, for its status (agentJobs)
      brain.ask(`On your own, from your to-do (nobody asked yet): ${job.ask}`, { scheduled: true })
      state.tried[job.key] = new Date(now).toISOString()
      if (brain.chat) state.turns[job.key] = { chat: brain.chat.id, turn }
      if (job.idea) takeIdea(job.idea, now)
      lines.push(`${agent}: ${job.key}`)
    } catch (err) {
      lines.push(`${agent}: ${err.message}`)
    }
  }
  for (const [key, at] of Object.entries(state.tried)) {
    if (now - Date.parse(at) < AGAIN_MS) continue
    delete state.tried[key]
    delete state.turns[key]
  }
  save(state)
  return lines
}
