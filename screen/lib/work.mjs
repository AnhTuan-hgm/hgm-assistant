import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { agentOf, devFor, emmaAsk, emmaKey, taskAsk, taskOwner } from './agents.mjs'
import { groupTasks, myTasks, torontoDay } from './asana.mjs'
import { brainForChat, createBrain, getBrain } from './brain.mjs'
import { getChat, listChats, saveChat } from './chats.mjs'
import { dismissedKeys } from './dismissed.mjs'
import { emmaInbox } from './emma.mjs'
import { listGroups } from './groups.mjs'
import { pausedUntil } from './pause.mjs'
import { findProposal } from './proposal.mjs'

/**
 * The team works its own to-do without being asked (AnhTuan's Loom, 2026-10-28: "Leo has a to-do list, but he didn't
 * proactively take action ... everybody is proactive to find a job and get it done"), like Sophia runs the daily loop.
 * Every 5 minutes of the working day (lib/loop.mjs workSlotAt) an idle Leo or Lucas takes the next of his Asana web
 * tasks that is theirs (lib/agents.mjs taskOwner), and an idle Emma the next Chat item she listed that is not just for
 * the team, one at a time, in a chat of their own titled "Work" in the AI group. They go as far as the Write policy lets them: a fix card or a draft he
 * taps, except that Leo's and Lucas's fix cards there run on his standing yes (standingYes); nothing is sent or merged
 * without him. A finished turn reports to Sophia like any other (lib/reports.mjs).
 */
const file = () => process.env.WORK_FILE ?? path.join(os.homedir(), '.hgm-screen', 'work.json')
export const WORKERS = ['leo', 'lucas', 'emma']
// ponytail: an item is taken again a week after it was last tried; marking it done would be exact.
const AGAIN_MS = 7 * 24 * 3600_000

/**
 * Standing yes for Run (AnhTuan to Olivia, 2026-10-28): the fix card Leo or Lucas ends a Work turn on one of his Asana
 * tasks with starts on its own, the way his Run tap starts it (app/api/fix-run), while that agent has fewer than MAX_OPEN
 * PRs open from such runs (state.runs). Above that, while the team is paused, for a card about a client site's booking
 * or money flow, and for a card from any other chat, it waits for his tap as before. Merge and Send stay his.
 */
export const MAX_OPEN = 2
// ponytail: words on the task and the card, not a reader; /fix itself also stops before a booking or money change.
const MONEY = /\b(book(s|ed|ing|ings)?|availability|checkout|cart|pay(s|ment|ments|out|outs)?|pric(e|es|ing)|rates?|deposits?|refunds?|invoices?|stripe|guesty|hostaway|lodgify|cloudbeds|ownerrez)\b/i
const PR = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/g
const exec = promisify(execFile)

/** OPEN, MERGED or CLOSED. OPEN when gh cannot tell, so a doubt keeps the next card waiting for his tap. */
async function prState(url) {
  try {
    return (await exec('gh', ['pr', 'view', url, '--json', 'state', '--jq', '.state'], { timeout: 30_000 })).stdout.trim() || 'OPEN'
  } catch {
    return 'OPEN'
  }
}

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

/** The next item on an agent's own list not tried in the last week, and what they are asked; null when none. */
export function pickWork(agent, { tasks = [], inbox = [], tried = {}, gone = new Set(), now = Date.now() }) {
  // not tried this week, and not put away by him (lib/dismissed.mjs)
  const fresh = (key) => !gone.has(key) && (!tried[key] || now - Date.parse(tried[key]) >= AGAIN_MS)
  if (agent === 'emma') {
    const item = inbox.find((i) => i.owner !== 'team' && fresh(emmaKey(i)))
    return item ? { key: emmaKey(item), ask: emmaAsk(item) } : null
  }
  const task = tasks.find((t) => taskOwner(t) === agent && fresh(`asana:${t.gid}`))
  return task ? { key: `asana:${task.gid}`, ask: taskAsk(task) } : null
}

const RECENT_MS = 3 * 24 * 3600_000 // like his to-do (lib/todo.mjs)
const DAY_MS = 24 * 3600_000

/**
 * What is on Lucas's or Leo's plate besides his Asana list, for their to-do on the AI page (AnhTuan's Looms, 2026-10-28:
 * "send to Leo, but on the Leo to-do list I haven't seen it" and "if I click on the CRM task, I should know what he did"):
 * code changes for their repos proposed in any chat in the last 3 days (lib/agents.mjs devFor), waiting for his Run or
 * started; Emma's items for them; and when each Asana task was last worked on in their Work chat.
 */
export function agentJobs(agent, now = Date.now()) {
  const name = agentOf(agent)?.name ?? ''
  const handed = []
  for (const item of listChats()) {
    if (now - Date.parse(item.updatedAt) > RECENT_MS) break // newest first
    const chat = getChat(item.id)
    const last = chat?.turns.findLastIndex((t) => t.role === 'assistant') ?? -1
    for (const [i, t] of (chat?.turns ?? []).entries()) {
      const p = t.proposal
      if (!p?.repo || devFor(p.repo) !== name) continue
      // a card not run is still his only on the chat's last reply (a later one replaced it, as in lib/todo.mjs); one he
      // ran shows for a day
      if (p.ran ? now - Date.parse(p.ran) > DAY_MS : i !== last) continue
      const from = agentOf(chat.agent)?.name ?? (chat.title || 'a chat')
      handed.push({ key: `${chat.id}-${i}`, kind: 'fix', title: `Code change in ${p.repo}`, sub: p.ask, at: p.ran || chat.updatedAt, ran: p.ran || '', from, chat: chat.id })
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
  const gone = dismissedKeys() // what he ticked or removed (lib/dismissed.mjs)
  return {
    handed: handed.filter((h) => !gone.has(h.key)).sort((a, b) => (b.at ?? '').localeCompare(a.at ?? '')),
    worked,
    workChat: state.chats?.[agent] ?? '',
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

/** How many PRs an agent has open from runs on the standing yes. Merged or closed ones leave the list. */
export async function openRuns(agent, { check = prState, now = Date.now() } = {}) {
  const over = new Set()
  for (const r of read().runs?.[agent] ?? []) {
    // no PR yet: a job still at work, or one a restart cut off, which stops counting a day later
    if (r.pr ? (await check(r.pr)) !== 'OPEN' : now - Date.parse(r.at) >= DAY_MS) over.add(r.card)
  }
  const state = read() // again after the awaits: another save may have landed meanwhile
  state.runs ??= {}
  state.runs[agent] = (state.runs[agent] ?? []).filter((r) => !over.has(r.card))
  save(state)
  return state.runs[agent].length
}

/** Once a run's job is done (its last turn_end, or an error): its PR kept, or the run dropped when it opened none. */
function notePr(agent, brain, card) {
  const done = (ev) => {
    if (ev.type !== 'error' && (ev.type !== 'turn_end' || ev.more)) return
    brain.emitter.off('event', done)
    const turns = brain.chat.turns
    const said = turns.slice(turns.findIndex((t) => t.proposal?.id === card) + 1).filter((t) => t.role === 'assistant')
    const pr = said.map((t) => t.text).join('\n').match(PR)?.at(-1) ?? ''
    const state = read()
    const runs = state.runs?.[agent] ?? []
    const run = runs.find((r) => r.card === card)
    if (!run) return
    if (pr) run.pr = pr
    else runs.splice(runs.indexOf(run), 1)
    save(state)
  }
  brain.emitter.on('event', done)
}

/** The standing yes for a fix card that ended a Work turn on his Asana task (`asked`). A line for the log. */
export async function standingYes(agent, card, asked, { brainFor = workBrain, check = prState, now = Date.now() } = {}) {
  if (pausedUntil(now)) return 'paused, waits for his tap'
  if (devFor(card.repo) === 'Lucas' && MONEY.test(`${asked}\n${card.ask}`)) return 'booking or money flow, waits for his tap'
  const open = await openRuns(agent, { check, now })
  if (open >= MAX_OPEN) return `${open} PRs open, waits for his tap`
  const state = read()
  const brain = brainFor(agent, state) // the Work chat's brain, a new one if the last went idle meanwhile
  const live = findProposal(brain.chat, card.id)
  if (!live || live.kind !== 'fix' || live.ran) return 'gone from the chat or ran already'
  // As his Run tap does (app/api/fix-run): the job, then the ran mark saved. Throws 'busy' if he started a turn meanwhile.
  brain.runFix(live)
  saveChat(brain.chat)
  state.runs ??= {}
  ;(state.runs[agent] ??= []).push({ card: live.id, repo: live.repo, chat: brain.chat.id, at: live.ran, pr: '' })
  save(state)
  notePr(agent, brain, live.id)
  return 'ran'
}

/** After a Work turn on his Asana task: a fix card it ended with goes to standingYes. */
function onCard(agent, brain, asked, opts) {
  const done = (ev) => {
    if (ev.type !== 'turn_end' && ev.type !== 'error') return
    brain.emitter.off('event', done)
    const card = brain.chat.turns.at(-1)?.proposal
    // a turn that went on (his line sent mid-reply, a handoff) is no longer only theirs: its card waits for his tap
    if (ev.type !== 'turn_end' || ev.more || card?.kind !== 'fix') return
    setImmediate(() =>
      standingYes(agent, card, asked, opts)
        .then((line) => console.log(`[work] ${agent}: ${card.repo} card, ${line}`))
        .catch((err) => console.error(`[work] ${agent}: ${card.repo} card not run: ${err.message}`)),
    )
  }
  brain.emitter.on('event', done)
}

/**
 * One work slot: each agent with something to do and an idle Work chat starts one turn on it, unless the team is paused
 * (lib/pause.mjs). Lines for the log.
 */
export async function startWork({ brainFor = workBrain, check = prState, tasks = null, inbox = null, now = Date.now() } = {}) {
  if (pausedUntil(now)) return ['paused']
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
  const state = read() // after the await above, so a save from a run on the standing yes meanwhile is kept
  state.tried ??= {}
  for (const agent of WORKERS) {
    const job = pickWork(agent, { tasks, inbox, tried: state.tried, gone, now })
    if (!job) continue
    const brain = brainFor(agent, state)
    if (brain.busy) {
      lines.push(`${agent}: busy, skipped`)
      continue
    }
    try {
      brain.ask(`On your own, from your to-do (nobody asked yet): ${job.ask}`, { scheduled: true })
      state.tried[job.key] = new Date(now).toISOString()
      lines.push(`${agent}: ${job.key}`)
      if (job.key.startsWith('asana:')) onCard(agent, brain, job.ask, { brainFor, check })
    } catch (err) {
      lines.push(`${agent}: ${err.message}`)
    }
  }
  for (const [key, at] of Object.entries(state.tried)) if (now - Date.parse(at) >= AGAIN_MS) delete state.tried[key]
  save(state)
  return lines
}
