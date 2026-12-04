import fs from 'node:fs'
import path from 'node:path'
import { REFRESH_ASK, agentOf, workLine } from './agents.mjs'
import { brainForChat, busyAgents, createBrain, getBrain, streamArgs } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { pausedUntil } from './pause.mjs'
import { fixTitle } from './proposal.mjs'
import { report } from './reports.mjs'
import { roomNamed, roomSoFar } from './rooms.mjs'
import { dataPath } from './settings.mjs'
import { holds, myTodo } from './todo.mjs'

/**
 * Design sync (AnhTuan, 2026-11-02): every 15 minutes of the working day (lib/loop.mjs syncTick), when the design work
 * moved since the last sync, one turn in the Design room. Cooper, its chair since he joined that day, is handed the design
 * team's recent work and AnhTuan's design comments since the last sync: he says where the work stands, reviews Noah's
 * latest mockup against the playbook, the design system, AA contrast and a phone width, and turns each new correction of
 * AnhTuan's into a playbook rule. Lucy compares with her references and gives at most three improvements; Noah says which
 * fixes he applies and puts the agreed change as one fix card. Lucy and Noah follow as a room member asked straight does
 * (lib/brain.mjs ask `then`), each handed the room as it is by then. Skipped while the team is paused, Cooper, Lucy or Noah
 * is at work, or a card of theirs from the last 12 hours waits for his tap (lib/todo.mjs holds). Unspoken like any loop
 * turn; a room reports nothing on its own, so the sync reports Cooper's review with Noah's answer to Sophia, which puts
 * it on the Team channel (lib/channel.mjs). The last sync's mark is kept in ~/.hgm-screen/design-sync.json, so a restart
 * does not sync again.
 */
const file = () => process.env.DESIGN_SYNC_FILE ?? dataPath('design-sync.json')
export const ROOM = 'Design'
/** Cooper and the two he leads: their chats and the room are the design work. */
const DESIGN_TEAM = ['jack', 'ava', 'noah']
export const SYNC_ASK =
  'Design sync, started by the screen every 15 minutes when the design work moved, not by AnhTuan. First, in a few lines: where the design work stands (the page or site, what is done, what is left, its PR or preview link), and your review of Noah\'s latest mockup against docs/design-playbook.md, docs/design-system/, AA contrast and a 390 px phone width: "Ready for AnhTuan" on a line of its own when it passes, else each fix it needs. Then, for each correction in AnhTuan\'s design comments above that the playbook does not have yet, a rule: propose them as one fix card for this hub (docs/design-playbook.md). Lucy compares with her references next and Noah decides after her, so bring nobody in.'
const AVA_PART =
  "Your part: compare where Cooper says the design stands, and his review, with your references (stay and hospitality sites, ~/Documents/For_You_Claude, his Figma files, Mobbin) and docs/design-playbook.md, read first. Give at most three improvements, the most valuable first, each in one line with the reference link or the playbook principle behind it. No card, no block."
const NOAH_PART =
  "Your part: say which of Cooper's fixes and Lucy's improvements you apply, and in one line why not the others. List what you agreed in a ```decisions block, then put that change as one fix card for the mockup in this hub's designs/ folder. Cooper said it is ready and nothing is worth changing: say so in one line, with no card."
// ponytail: what the screen recorded, like Olivia's daily review; a PR changed on GitHub alone waits for the next.
const RECENT_MS = 3 * 24 * 3600_000 // like his to-do (lib/todo.mjs)
const MAX_COMMENTS = 15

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
 * One of his own messages, not a turn the screen started (this sync, a work turn or an item the agent put on their own
 * To-do, lib/agents.mjs workLine; his Refresh tap).
 */
const his = (t) => t.role === 'you' && (t.text?.trim() || t.media?.length) && t.text !== SYNC_ASK && t.text !== REFRESH_ASK && !workLine(t.text)

/**
 * The design work in the last 3 days, from Cooper's, Lucy's and Noah's chats and the Design room: `lines`, each code change
 * with where it stands; `comments`, AnhTuan's messages there after `since` (a Loom, a note on a mockup), each with the
 * start of the reply that answered it, for Cooper to turn into playbook rules; `key`, what moved it, the same when nothing
 * did: each job run and when it ended, each PR pushed live, and each message of his. A card not run yet is no change.
 */
export function designWork(room, since = '', now = Date.now()) {
  const marks = []
  const jobs = []
  const comments = []
  for (const item of listChats()) {
    if (now - Date.parse(item.updatedAt) > RECENT_MS) break // newest first
    if (item.id !== room.id && !DESIGN_TEAM.includes(item.agent)) continue
    const where = item.id === room.id ? `the ${ROOM} room` : `${agentOf(item.agent)?.name}'s chat "${item.title}"`
    let job = null
    const turns = getChat(item.id)?.turns ?? []
    turns.forEach((t, i) => {
      const p = t.proposal
      if (his(t)) {
        marks.push(`${item.id}|${t.at}`)
        if ((t.at ?? '') <= since) return
        const reply = turns.slice(i + 1).find((x) => x.role === 'assistant')?.text ?? ''
        const files = t.media?.length ? ` (with ${t.media.length} file${t.media.length > 1 ? 's' : ''} he attached)` : ''
        comments.push({ at: t.at ?? '', line: `- ${(t.at ?? '').slice(0, 10)}, in ${where}: ${t.text.slice(0, 600)}${files}${reply ? `\n  Answered: ${reply.slice(0, 300)}` : ''}` })
      } else if (p?.kind === 'fix') {
        job = { what: `code change for ${p.repo}: ${fixTitle(p.ask)}`, how: p.done ? 'job done' : p.ran ? 'job running' : p.cancelled ? 'cancelled' : 'waiting for his Run' }
        jobs.push(job)
        if (p.ran) marks.push(`${p.id}|${p.done ?? ''}`)
      } else if (p?.kind === 'push') {
        if (job) job.how += `, PR ${p.pr}${p.pushed ? ' pushed live' : ' waiting for his Push live'}`
        if (p.pushed) marks.push(`${p.pr}|live`)
      }
    })
  }
  return {
    key: marks.sort().join('\n'),
    lines: jobs.slice(0, 12).map((j) => `- ${j.what} (${j.how})`),
    comments: comments.sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_COMMENTS).map((c) => c.line),
  }
}

/** The Design room's brain: the live one when a page has it open, else its saved chat resumed. */
function roomBrain(room) {
  const saved = getChat(room.id)
  return saved && (brainForChat(saved.id) ?? getBrain(createBrain(saved).session))
}

/** One who answers after Cooper's first reply, handed the room as it is when their turn comes. */
const step = (brain, agent, part) => ({
  agent,
  args: () =>
    streamArgs(agent, [`Design sync in the "${ROOM}" meeting room on AnhTuan's screen, started by the screen, not by him. Cooper chairs it; Lucy and Noah are in it.`, `The room so far:\n${roomSoFar(brain.chat?.turns ?? [])}`, part].join('\n\n')),
})

const unlabel = (text = '') => text.replace(/^\*\*[^*\n]+:\*\*\s*/, '')

/** One sync slot: the sync, or why it is skipped. A line for the log. */
export function startSync(now = Date.now(), brainFor = roomBrain) {
  if (pausedUntil(now)) return 'skipped: the team is paused'
  const room = roomNamed(ROOM)
  if (!room) return `skipped: no ${ROOM} room`
  const busy = busyAgents()
  const at = DESIGN_TEAM.find((a) => busy.has(a))
  if (at) return `skipped: ${agentOf(at).name} is at work`
  if (myTodo(now).some((i) => holds(i, now) && DESIGN_TEAM.includes(i.agent))) return "skipped: a card of Cooper's, Lucy's or Noah's waits for his tap"
  const last = read()
  const { key, lines, comments } = designWork(room, last.at ?? '', now)
  if (key === last.key) return 'skipped: nothing new since the last sync'
  const brain = brainFor(room)
  if (!brain) return `skipped: the ${ROOM} room's chat is gone`
  if (brain.busy) return `skipped: the ${ROOM} room is busy`
  brain.chat.notes = [
    ...(brain.chat.notes ?? []),
    ['The design work in the last 3 days, as the screen recorded it:', ...(lines.length ? lines : ['(no code change)'])].join('\n'),
    ["AnhTuan's design comments since the last sync:", ...(comments.length ? comments : ['(none)'])].join('\n'),
  ]
  const start = brain.chat.turns.length
  const done = (ev) => {
    if ((ev.type !== 'turn_end' && ev.type !== 'error') || ev.more) return
    brain.emitter.off('event', done)
    const said = brain.chat?.turns.slice(start).filter((t) => t.role === 'assistant') ?? []
    const [jack, noah] = [said[0]?.text, said.length > 1 ? said.at(-1)?.text : '']
    report({ agent: 'jack', asked: 'Design sync', said: [unlabel(jack), noah].filter(Boolean).join('\n\n'), chat: room.id })
  }
  brain.emitter.on('event', done)
  brain.ask(SYNC_ASK, { scheduled: true, what: 'Where the design work stands', why: 'Design sync', then: [step(brain, 'ava', AVA_PART), step(brain, 'noah', NOAH_PART)] })
  save({ key, at: new Date(now).toISOString() })
  return 'started'
}
