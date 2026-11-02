import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { agentOf } from './agents.mjs'
import { brainForChat, busyAgents, createBrain, getBrain, streamArgs } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { pausedUntil } from './pause.mjs'
import { fixTitle } from './proposal.mjs'
import { report } from './reports.mjs'
import { roomNamed, roomSoFar } from './rooms.mjs'
import { myTodo } from './todo.mjs'

/**
 * Design sync (AnhTuan, 2026-11-02): every 15 minutes of the working day (lib/loop.mjs syncTick), when Noah's design work
 * moved since the last sync, one turn in the Design room: Noah, its chair, says where his current design stands; Ava
 * compares it with her references and docs/design-playbook.md and gives at most three improvements; Noah says which he
 * applies and puts the agreed change as one fix card. Ava and Noah's second answer follow as a room member asked straight
 * does (lib/brain.mjs ask `then`), each handed the room as it is by then. Skipped while the team is paused, Noah or Ava is
 * at work, or a card of theirs waits for his tap. Unspoken like any loop turn; a room reports nothing on its own, so the
 * sync reports Noah's last answer to Sophia, which puts it on the Team channel (lib/channel.mjs). The last sync's mark
 * is kept in ~/.hgm-screen/design-sync.json, so a restart does not sync again.
 */
const file = () => process.env.DESIGN_SYNC_FILE ?? path.join(os.homedir(), '.hgm-screen', 'design-sync.json')
export const ROOM = 'Design'
export const SYNC_ASK =
  'Design sync, started by the screen every 15 minutes when your design work moved, not by AnhTuan. Say in a few lines where your current design stands: the page or site, what is done, what is left, and its PR or preview link. Ava compares it with her references next and then you decide, so bring nobody in and make no card in this reply.'
const AVA_PART =
  'Your part: compare where Noah says his design stands with your references (stay and hospitality sites, ~/Documents/For_You_Claude, his Figma files, Mobbin) and docs/design-playbook.md, read first. Give at most three improvements, the most valuable first, each in one line with the reference link or the playbook principle behind it. No card, no block.'
const NOAH_PART =
  "Your part: say which of Ava's improvements you apply, and in one line why not the others. List what you agreed in a ```decisions block, then put that change as one fix card for the repo it belongs in. Nothing worth changing: say so in one line, with no card."
// ponytail: what the screen recorded, like Olivia's daily review; a PR of his changed on GitHub alone waits for the next.
const RECENT_MS = 3 * 24 * 3600_000 // like his to-do (lib/todo.mjs)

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
  fs.writeFileSync(tmp, JSON.stringify(state))
  fs.renameSync(tmp, file())
}

/**
 * Noah's design work in the last 3 days, from his chats and the Design room he chairs: `lines`, each code change with
 * where it stands, for him; `key`, what moved it, the same when nothing did: each job he ran and when it ended, each PR
 * pushed live, and how many messages AnhTuan wrote in the room. A card not run yet is no change.
 */
export function noahWork(room, now = Date.now()) {
  const marks = []
  const jobs = []
  for (const item of listChats()) {
    if (now - Date.parse(item.updatedAt) > RECENT_MS) break // newest first
    if (item.agent !== 'noah') continue
    let job = null
    for (const { proposal: p } of getChat(item.id)?.turns ?? []) {
      if (p?.kind === 'fix') {
        job = { what: `code change for ${p.repo}: ${fixTitle(p.ask)}`, how: p.done ? 'job done' : p.ran ? 'job running' : p.cancelled ? 'cancelled' : 'waiting for his Run' }
        jobs.push(job)
        if (p.ran) marks.push(`${p.id}|${p.done ?? ''}`)
      } else if (p?.kind === 'push') {
        if (job) job.how += `, PR ${p.pr}${p.pushed ? ' pushed live' : ' waiting for his Push live'}`
        if (p.pushed) marks.push(`${p.pr}|live`)
      }
    }
  }
  const his = getChat(room.id)?.turns.filter((t) => t.role === 'you' && t.text !== SYNC_ASK).length ?? 0
  return { key: [`${room.id}|${his}`, ...marks.sort()].join('\n'), lines: jobs.slice(0, 12).map((j) => `- ${j.what} (${j.how})`) }
}

/** The Design room's brain: the live one when a page has it open, else its saved chat resumed. */
function roomBrain(room) {
  const saved = getChat(room.id)
  return saved && (brainForChat(saved.id) ?? getBrain(createBrain(saved).session))
}

/** One who answers after Noah's first reply, handed the room as it is when their turn comes. */
const step = (brain, agent, part) => ({
  agent,
  args: () =>
    streamArgs(agent, [`Design sync in the "${ROOM}" meeting room on AnhTuan's screen, started by the screen, not by him. Noah chairs it; Ava is in it.`, `The room so far:\n${roomSoFar(brain.chat?.turns ?? [])}`, part].join('\n\n')),
})

/** One sync slot: the sync, or why it is skipped. A line for the log. */
export function startSync(now = Date.now(), brainFor = roomBrain) {
  if (pausedUntil(now)) return 'skipped: the team is paused'
  const room = roomNamed(ROOM)
  if (!room) return `skipped: no ${ROOM} room`
  const busy = busyAgents()
  const at = ['noah', 'ava'].find((a) => busy.has(a))
  if (at) return `skipped: ${agentOf(at).name} is at work`
  if (myTodo(now).some((i) => i.card && (i.agent === 'noah' || i.agent === 'ava'))) return "skipped: a card of Noah's or Ava's waits for his tap"
  const { key, lines } = noahWork(room, now)
  if (key === read().key) return 'skipped: nothing new since the last sync'
  const brain = brainFor(room)
  if (!brain) return `skipped: the ${ROOM} room's chat is gone`
  if (brain.busy) return `skipped: the ${ROOM} room is busy`
  brain.chat.notes = [...(brain.chat.notes ?? []), ['Your design work in the last 3 days, as the screen recorded it:', ...(lines.length ? lines : ['(no code change of yours)'])].join('\n')]
  const start = brain.chat.turns.length
  const done = (ev) => {
    if ((ev.type !== 'turn_end' && ev.type !== 'error') || ev.more) return
    brain.emitter.off('event', done)
    const said = brain.chat?.turns.slice(start).findLast((t) => t.role === 'assistant')?.text ?? ''
    report({ agent: 'noah', asked: 'Design sync', said: said.replace(/^\*\*[^*\n]+:\*\*\s*/, ''), chat: room.id })
  }
  brain.emitter.on('event', done)
  brain.ask(SYNC_ASK, { scheduled: true, then: [step(brain, 'ava', AVA_PART), step(brain, 'noah', NOAH_PART)] })
  save({ key, at: new Date(now).toISOString() })
  return 'started'
}
