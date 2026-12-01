import fs from 'node:fs'
import path from 'node:path'
import { workStatus } from './agent-status.mjs'
import { DEVELOPERS, agentOf, emmaAsk, emmaKey, inOrder, makerOf, taskAsk, taskOwner } from './agents.mjs'
import { groupTasks, myTasks, torontoDay } from './asana.mjs'
import { brainForChat, busyAgents, createBrain, getBrain } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { dismissedKeys } from './dismissed.mjs'
import { emmaInbox } from './emma.mjs'
import { WORK_ASK, jobMinutes } from './estimate.mjs'
import { listGroups } from './groups.mjs'
import { orderOf } from './order.mjs'
import { pausedUntil } from './pause.mjs'
import { PR_LINK, fixTitle } from './proposal.mjs'
import { inLine, queueOf } from './queue.mjs'
import { quietPhase } from './quiet.mjs'
import { dataPath } from './settings.mjs'
import { planOf, siteOf } from './sites.mjs'
import { stoppedAgents } from './stop.mjs'
import { holds, myTodo } from './todo.mjs'

/**
 * The team works its own to-do without being asked (AnhTuan's Loom, 2026-10-28: "Leo has a to-do list, but he didn't
 * proactively take action ... everybody is proactive to find a job and get it done"), like Sophia runs the daily loop.
 * Around the clock, every 5 minutes of the working day and every 15 otherwise (lib/loop.mjs workSlotAt), an idle
 * developer (Lucas, Leo, Luke, Mike, or Olivia for the hub) takes the next of his Asana web
 * tasks that is theirs (lib/agents.mjs taskOwner), and an idle Emma the next Chat item she listed that is not just for
 * the team, one at a time, in a chat of their own titled "Work" in the AI group. They go as far as the Write policy lets them: a fix card or a draft he
 * taps; nothing is sent, run or merged without him. A finished turn reports to Sophia like any other (lib/reports.mjs).
 */
const file = () => process.env.WORK_FILE ?? dataPath('work.json')
// not Felix: hands-on, he works only when AnhTuan asks him in his own chat (Olivia's chat, 2026-12-01)
export const WORKERS = [...DEVELOPERS.filter((id) => id !== 'felix'), 'emma']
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
 * the order he dragged their lines into (lib/order.mjs): the top one comes first. `what` and `why` name the turn on the
 * AI page while it runs (lib/brain.mjs doingOf).
 */
export function pickWork(agent, { tasks = [], inbox = [], tried = {}, gone = new Set(), order = [], now = Date.now() }) {
  // not tried this week, and not put away by him (lib/dismissed.mjs)
  const fresh = (key) => !gone.has(key) && (!tried[key] || now - Date.parse(tried[key]) >= AGAIN_MS)
  if (agent === 'emma') {
    const item = inOrder(inbox, order, emmaKey).find((i) => i.owner !== 'team' && fresh(emmaKey(i)))
    return item ? { key: emmaKey(item), ask: emmaAsk(item), what: fixTitle(item.what ?? ''), why: OWN } : null
  }
  const task = inOrder(tasks, order, (t) => `asana:${t.gid}`).find((t) => taskOwner(t) === agent && fresh(`asana:${t.gid}`))
  if (task) return { key: `asana:${task.gid}`, ask: taskAsk(task), what: task.name, why: OWN }
  // nothing of Lucas's: he studies a PMS API instead, every 30 minutes of the working day (AnhTuan, 2026-11-02); each
  // weekday's first goes to Cloudbeds and counts toward the 30 minutes too (AnhTuan to Lucas, 2026-11-06)
  if (agent !== 'lucas' || !quietPhase(new Date(now))) return null
  const cloudbeds = `research:cloudbeds:${torontoDay(new Date(now).toISOString())}`
  const recent = (key) => tried[key] && now - Date.parse(tried[key]) < RESEARCH_MS
  if (recent(RESEARCH) || recent(cloudbeds)) return null
  const why = 'nothing on their list'
  return tried[cloudbeds] ? { key: RESEARCH, ask: RESEARCH_ASK, what: 'PMS API research', why } : { key: cloudbeds, ask: CLOUDBEDS_ASK, what: 'Cloudbeds API research', why }
}

const OWN = 'their own to-do'
const RESEARCH = 'research'
const RESEARCH_MS = 30 * 60_000
// ponytail: his Work chat's claude session is his notes; a long run of research may outgrow what it keeps.
export const RESEARCH_ASK =
  'Nothing on your list now, so research for your future work building AI websites: the PMS APIs they will be built on, Guesty, Hospitable, Cloudbeds and others like them (Hostaway, OwnerRez, Lodgify). Take the next PMS, or the next open question your research earlier in this chat left; never ground you have covered. Read its official API docs in your browser: sign-in, listings, availability and rates, quotes, reservations, webhooks, rate limits and a sandbox, and set them against what registry/ai-sites.md says the AI sites use today. Report in a few lines what you learned, with the doc links, and what it means for building an AI site on it. Reading only: no card, no code change, no message.'
// each weekday's first research turn, before RESEARCH_ASK takes the rest of the day
export const CLOUDBEDS_ASK =
  'Nothing on your list now, so research for your future work building AI websites, and the first research of each weekday goes to Cloudbeds (AnhTuan, 2026-11-06: "do cloudbed PMS research every day"). Take the next open Cloudbeds question your research earlier in this chat left; never ground you have covered. Read the official Cloudbeds API docs in your browser: sign-in, properties and rooms, availability and rates, quotes, reservations, webhooks, rate limits and a sandbox, and set them against what hgmwebteam/Template---Cloudbeds (the Cloudbeds site template) holds so far and what registry/ai-sites.md says the AI sites use today. Report in a few lines what you learned, with the doc links, and what it means for building the Cloudbeds template. Reading only: no card, no code change, no message.'

const RECENT_MS = 3 * 24 * 3600_000 // like his to-do (lib/todo.mjs)
const DAY_MS = 24 * 3600_000

/**
 * What a code change job did, from the turns after its card: its summary's opening bold line (lib/brain.mjs fixArgs),
 * without the developer's name label it streams under or the Done it opens with, else its PR's title from its Push live
 * card; '' when neither.
 */
function jobDone(turns, by) {
  const job = turns.find((t) => t.role === 'assistant')
  let text = (job?.text ?? '').slice(job?.steps ?? 0).trim()
  if (text.startsWith(`**${by}:**`)) text = text.slice(by.length + 5).trim()
  text = text.replace(/^(?:\*\*)?done\b[.!]?(?:\*\*)?\s*/i, '')
  return text.match(/^\*\*([^*\n]+)\*\*/)?.[1].trim() || turns.find((t) => t.proposal?.kind === 'push')?.proposal.title || ''
}

/**
 * What is on a developer's plate besides his Asana list, for their to-do on the AI page (AnhTuan's Looms, 2026-10-28:
 * "send to Leo, but on the Leo to-do list I haven't seen it" and "if I click on the CRM task, I should know what he did"):
 * code changes they make proposed in any chat in the last 3 days (lib/agents.mjs makerOf), waiting for his Run or
 * started; Emma's items for them; and when each Asana task was last worked on in their Work chat. Each line's `status`
 * (lib/agent-status.mjs workStatus): a code change's from its card on, an item's from its turn in their Work chat on.
 */
export function agentJobs(agent, now = Date.now()) {
  const name = agentOf(agent)?.name ?? ''
  const state = read()
  const workChat = state.chats?.[agent] ?? ''
  const handed = []
  for (const item of listChats()) {
    if (now - Date.parse(item.updatedAt) > RECENT_MS) break // newest first
    const chat = getChat(item.id)
    const turns = chat?.turns ?? []
    const last = turns.findLastIndex((t) => t.role === 'assistant')
    const busy = Boolean(brainForChat(item.id)?.busy)
    for (const [i, t] of turns.entries()) {
      const p = t.proposal
      if (!p?.repo || makerOf(p) !== name) continue
      // a card not run is still his only on the chat's last reply (a later one replaced it, as in lib/todo.mjs); one he
      // ran shows for a day
      if (p.ran ? now - Date.parse(p.ran) > DAY_MS : i !== last || p.replaced) continue
      const from = agentOf(chat.agent)?.name ?? (chat.title || 'a chat')
      // its work runs to the chat's next code change: the job, then its PR's Push live card
      const next = turns.findIndex((x, j) => j > i && x.proposal?.kind === 'fix')
      const end = next < 0 ? turns.length : next
      const status = workStatus(turns.slice(i, end), { busy, end: end === turns.length })
      // what it changes, and once its job is done, what it did
      const done = p.ran && status !== 'working' ? jobDone(turns.slice(i + 1, end), name) : ''
      // how long its job took once it ended, and how long their jobs usually take (lib/estimate.mjs), for its time
      const took = p.ran && (p.done || status !== 'working') ? jobMinutes(turns, i) : null
      // for its details (components/agent-orbit.tsx JobDialog): the job's plan from its output, live while it runs, and
      // its PR, the Push live card's or the first PR link it gives
      const job = p.ran ? turns.slice(i + 1, end).find((x) => x.role === 'assistant') : null
      const text = job?.text ?? (busy && end === turns.length && p.ran ? (brainForChat(item.id)?.raw ?? '') : '')
      const pr = turns.slice(i + 1, end).find((x) => x.proposal?.kind === 'push')?.proposal.pr ?? PR_LINK.exec(text)?.[0] ?? ''
      handed.push({
        key: `${chat.id}-${i}`,
        kind: 'fix',
        title: fixTitle(done || p.ask),
        sub: p.ask,
        at: p.ran || chat.updatedAt,
        ran: p.ran || '',
        from,
        // who handed it: the agent whose chat proposed it, the agent themself in their Work chat, else AnhTuan, who asked
        // them in their own chat or a chat with no agent
        by: chat.agent && chat.agent !== agent ? chat.agent : chat.id === workChat && workChat ? agent : 'me',
        chat: chat.id,
        proposal: p.id, // its card's id: the popup's Run taps the same card (components/agent-orbit.tsx JobDialog)
        status,
        repo: p.repo,
        site: siteOf(p.repo),
        plan: planOf(text),
        pr,
        ...(took !== null && { took: Math.max(1, Math.round(took)) }),
        ...(p.usual && { usual: p.usual }),
      })
    }
  }
  for (const x of emmaInbox().items) {
    if (x.owner !== name) continue
    const sub = `${x.what}${x.next ? ` Next: ${x.next}` : ''}`
    const ask = `Emma flagged this for you: ${x.from || 'someone'} in ${x.where || x.space} (${x.space}): ${sub} Read it and work it: find the code it touches and say what you would change; if it is a code change, propose it as a fix card.`
    handed.push({ key: emmaKey(x), kind: 'emma', title: [x.from, x.where].filter(Boolean).join(' · ') || 'From Emma', sub, at: x.when, from: 'Emma', by: 'emma', ask })
  }
  const worked = Object.fromEntries(
    Object.entries(state.tried ?? {})
      .filter(([key]) => key.startsWith('asana:'))
      .map(([key, at]) => [key.slice(6), at]),
  )
  // each item they took on their own, from its turn in their Work chat to the next item's (startWork keeps where)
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
 * (lib/pause.mjs) or a card of theirs from the last 12 hours still waits for his Run or Send (lib/todo.mjs holds), so
 * their cards do not pile up on him (his ask to Olivia, 2026-10-28), or they are at work in another chat or have his
 * queue to work (lib/queue.mjs). Lines for the log.
 */
export async function startWork({ brainFor = workBrain, tasks = null, inbox = null, now = Date.now() } = {}) {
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
  const gone = dismissedKeys()
  const todo = myTodo(now)
  const waiting = new Set(todo.filter((i) => holds(i, now)).map((i) => i.agent)) // cards only (holds)
  const busy = busyAgents()
  state.turns ??= {}
  const stopped = stoppedAgents() // his Stop on an agent (lib/stop.mjs): no work of theirs until Start
  for (const agent of WORKERS) {
    if (stopped[agent]) continue
    const job = pickWork(agent, { tasks, inbox, tried: state.tried, gone, order: orderOf(agent), now })
    if (!job) continue
    if (waiting.has(agent)) {
      lines.push(`${agent}: a card waits for his tap, skipped`)
      continue
    }
    // what he queued for them comes first (lib/queue.mjs), and one turn at a time, in whichever chat it runs; an item in
    // progress, or one that came back twice and waits for him, holds nothing
    if (queueOf(agent).some(inLine) || busy.has(agent)) {
      lines.push(`${agent}: ${busy.has(agent) ? 'busy' : 'his queue first'}, skipped`)
      continue
    }
    // a line stays on his to-do only while it is its chat's last reply (lib/todo.mjs): a card too old to hold them, or an
    // ask for him, which holds nobody, that ends their Work chat is left there for its 3 days, and this turn starts a new
    // Work chat (workBrain) (Olivia's daily review, 2026-11-30: Mike's 12:05 PM ask to add Sally Farag in Sanity Studio
    // left My to-do when his 12:36 PM Work turn ran in the same chat)
    if (todo.some((i) => i.chat === state.chats?.[agent])) delete state.chats[agent]
    const brain = brainFor(agent, state)
    if (brain.busy) {
      lines.push(`${agent}: busy, skipped`)
      continue
    }
    try {
      const turn = brain.chat?.turns.length // where its work starts in the Work chat, for its status (agentJobs)
      brain.ask(WORK_ASK + job.ask, { scheduled: true, what: job.what, why: job.why })
      state.tried[job.key] = new Date(now).toISOString()
      if (brain.chat) state.turns[job.key] = { chat: brain.chat.id, turn }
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
