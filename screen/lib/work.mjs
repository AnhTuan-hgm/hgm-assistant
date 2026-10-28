import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { emmaAsk, taskAsk, taskOwner } from './agents.mjs'
import { groupTasks, myTasks, torontoDay } from './asana.mjs'
import { brainForChat, createBrain, getBrain } from './brain.mjs'
import { getChat } from './chats.mjs'
import { emmaInbox } from './emma.mjs'
import { listGroups } from './groups.mjs'

/**
 * The team works its own to-do without being asked (AnhTuan's Loom, 2026-10-28: "Leo has a to-do list, but he didn't
 * proactively take action ... everybody is proactive to find a job and get it done"), like Sophia runs the daily loop.
 * At each work slot (lib/loop.mjs workSlotAt) Leo and Lucas each take the next of his Asana web tasks that is theirs
 * (lib/agents.mjs taskOwner), and Emma the next Chat item she listed that is not just for the team, one each, in a chat
 * of their own titled "Work" in the AI group. They go as far as the Write policy lets them: a fix card or a draft he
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

/** The next item on an agent's own list not tried in the last week, and what they are asked; null when none. */
export function pickWork(agent, { tasks = [], inbox = [], tried = {}, now = Date.now() }) {
  const fresh = (key) => !tried[key] || now - Date.parse(tried[key]) >= AGAIN_MS
  if (agent === 'emma') {
    const keyOf = (i) => `emma:${i.space}:${i.what.slice(0, 80)}`
    const item = inbox.find((i) => i.owner !== 'team' && fresh(keyOf(i)))
    return item ? { key: keyOf(item), ask: emmaAsk(item) } : null
  }
  const task = tasks.find((t) => taskOwner(t) === agent && fresh(`asana:${t.gid}`))
  return task ? { key: `asana:${task.gid}`, ask: taskAsk(task) } : null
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

/** One work slot: each agent with something to do and an idle Work chat starts one turn on it. Lines for the log. */
export async function startWork({ brainFor = workBrain, tasks = null, inbox = null, now = Date.now() } = {}) {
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
  for (const agent of WORKERS) {
    const job = pickWork(agent, { tasks, inbox, tried: state.tried, now })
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
    } catch (err) {
      lines.push(`${agent}: ${err.message}`)
    }
  }
  for (const [key, at] of Object.entries(state.tried)) if (now - Date.parse(at) >= AGAIN_MS) delete state.tried[key]
  save(state)
  return lines
}
