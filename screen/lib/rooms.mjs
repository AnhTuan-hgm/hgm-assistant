import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { AGENTS, GO_ROUND, WHOLE_TEAM, agentOf } from './agents.mjs'
import { getChat, newChatId, saveChat } from './chats.mjs'
import { moveChat } from './groups.mjs'
import { commandTitle, fixTitle, stepTitle } from './proposal.mjs'

/**
 * Meeting rooms on the AI page (AnhTuan's Loom and Figma sketch, 2026-10-30): a chat with members and a chair. The chair is
 * the chat's agent and answers each of his messages, bringing members in by name with the usual handoff (lib/brain.mjs);
 * "@Name" in his message has that member answer him straight, and Go round has each one give a line, then stops. The
 * chair keeps the room's Decisions with a decisions block (lib/proposal.mjs takeNeeds), and each card made there joins
 * them. Kept in ~/.hgm-screen/rooms.json; a deleted room's chat stays, one of the chair's chats in their History.
 * @typedef {{ id: string, name: string, chair: string, members: string[], decisions: { text: string, at: string }[] }} Room
 */
const file = () => process.env.ROOMS_FILE ?? path.join(os.homedir(), '.hgm-screen', 'rooms.json')
const MAX_DECISIONS = 50

/** The three he started with: Design, Dev and the whole team, each with its chair first. Jack chairs Design since 2026-11-02. */
const SEED = [
  ['Design', 'jack', ['ava', 'noah']],
  ['Dev', 'lucas', ['leo', 'luke', 'mike']],
  [WHOLE_TEAM, 'sophia', AGENTS.map((a) => a.id)],
]

/** The rooms; null when none were ever made, so the first listRooms seeds them. A file that will not parse is no rooms. */
function read() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return Array.isArray(kept) ? kept : []
  } catch (err) {
    return err.code === 'ENOENT' ? null : []
  }
}

function save(rooms) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(rooms, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file())
  return rooms
}

const cleanName = (name) => (typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, 40) : '')
/** Known agents, once each, the chair left out: the chair is in every room of theirs already. */
function cleanMembers(members, chair) {
  if (!Array.isArray(members)) throw new Error('members: a list')
  if (members.some((m) => !agentOf(m))) throw new Error('unknown member')
  return [...new Set(members)].filter((m) => m !== chair)
}

/** A room and its chat, a chat with the chair titled by the room, in `group` (the AI group) so it is in History once the room goes. */
function make(name, chair, members, group) {
  const now = new Date().toISOString()
  const id = newChatId()
  saveChat({ id, title: name, createdAt: now, updatedAt: now, claudeSessionId: '', turns: [], agent: chair })
  if (group) moveChat(id, group)
  return { id, name, chair, members: cleanMembers(members, chair), decisions: [] }
}

/** Every room, his newest first. The first read ever makes the three he started with, their chats in `group`. */
export function listRooms(group = '') {
  return read() ?? save(SEED.map(([name, chair, members]) => make(name, chair, members, group)))
}

/** The room whose chat this is, or null. Never seeds: the brain asks this of every chat. */
export const roomOf = (id) => (id && read()?.find((r) => r.id === id)) || null

/** The room with this name, or null. Never seeds, like roomOf: the loop asks it (lib/design-sync.mjs). */
export const roomNamed = (name) => read()?.find((r) => r.name === name) ?? null

/** The room's last turns, for one who answers there outside the chair's session (straightAsk, lib/design-sync.mjs). */
export const roomSoFar = (turns) =>
  turns
    .slice(-8)
    .map((t) => `${t.role === 'you' ? 'AnhTuan: ' : ''}${t.text.slice(0, 1500)}`)
    .join('\n\n')

/** His New room: a name, a chair and members. It goes first, above the ones before it (AnhTuan, 2026-10-30). */
export function createRoom({ name, chair, members = [] } = {}, group = '') {
  if (!cleanName(name)) throw new Error('name: required')
  if (!agentOf(chair)) throw new Error('unknown chair')
  const rooms = listRooms(group)
  const room = make(cleanName(name), chair, members, group)
  save([room, ...rooms])
  return room
}

/**
 * Jack took the Design room's chair from Noah (AnhTuan, 2026-11-02). When the server starts (instrumentation.ts), the
 * room named `name` chaired by someone else gets `chair`: the one before stays in it as a member, its chat becomes the new
 * chair's (so its next reply is in his job description and voice, with the room's history), and the new chair joins the
 * Whole team room. Run again, it finds nothing to change. Lines for the log.
 */
// ponytail: checks at every start, like lib/rename-agent.mjs; delete it, and its call, once a restart has carried it over.
export function seatChair(name, chair) {
  const rooms = read()
  const room = rooms?.find((r) => r.name === name)
  if (!room || room.chair === chair || !agentOf(chair)) return []
  room.members = cleanMembers([room.chair, ...room.members], chair)
  room.chair = chair
  const chat = getChat(room.id)
  if (chat) saveChat({ ...chat, agent: chair })
  const whole = rooms.find((r) => r.name === WHOLE_TEAM)
  if (whole && whole.chair !== chair && !whole.members.includes(chair)) whole.members.push(chair)
  save(rooms)
  return [`${name} room: ${nameOf(chair)} chairs it`]
}

/** His + and × on the room's faces: who is in it besides the chair. */
export function setMembers(id, members) {
  const rooms = listRooms()
  const room = rooms.find((r) => r.id === id)
  if (!room) throw new Error('unknown room')
  room.members = cleanMembers(members, room.chair)
  save(rooms)
  return room
}

/** His delete, after an are-you-sure: the room goes; its chat stays, as one of the chair's. Whole team stays. */
export function deleteRoom(id) {
  const rooms = listRooms()
  const room = rooms.find((r) => r.id === id)
  if (!room) throw new Error('unknown room')
  if (room.name === WHOLE_TEAM) throw new Error('the Whole team room stays')
  save(rooms.filter((r) => r.id !== id))
}

/** Lines for the room's Decisions: what the chair says was agreed, and the cards made there. The newest MAX_DECISIONS stay. */
export function addDecisions(id, lines) {
  const rooms = read() ?? []
  const room = rooms.find((r) => r.id === id)
  if (!room || !lines.length) return
  const at = new Date().toISOString()
  room.decisions = [...room.decisions, ...lines.map((text) => ({ text: text.slice(0, 300), at }))].slice(-MAX_DECISIONS)
  save(rooms)
}

/** A card made in a room, as a line of its Decisions (lib/proposal.mjs extractProposal's drafts). */
export const cardLine = (d) =>
  d.kind === 'fix' ? `Card: code change for ${d.repo}: ${fixTitle(d.ask)}`
  : d.kind === 'push' ? `Card: Push live for ${d.title || d.pr}`
  : d.kind === 'step' ? `Card: live step: ${stepTitle(d)}`
  : d.kind === 'command' ? `Card: command: ${commandTitle(d)}`
  : `Card: Chat draft for ${d.space}`

const nameOf = (id) => agentOf(id)?.name ?? id

/**
 * What the chair is told with each of his messages in the room (lib/brain.mjs ask), so a member added or taken out counts
 * at once. The handoff block is spelled out with the room's members, not the whole team every agent's role names.
 */
export function roomNote(room) {
  const who = room.members.map((id) => `${nameOf(id)} (${id}, ${agentOf(id)?.role})`).join(', ')
  return [
    `[Meeting room "${room.name}"] You chair this room on AnhTuan's screen. In it with you: ${who || 'nobody yet'}.`,
    "Answer his message yourself. When a part of it is a member's, say in one line who you are bringing in and why, then end your reply with this block and nothing after it; they answer in this room in their own voice:",
    '```handoff',
    `<one of: ${room.members.join(', ') || 'none'}>`,
    '<what you need from them, with everything they need to know>',
    '```',
    'When the room agrees something, list it before any other block, in a block of its own: ```decisions on one line, one decision per line, then ``` to close it. It goes on the room\'s Decisions list.',
    'The room sends nothing outside the screen: a message goes out only as a draft he taps Send on, and a code change only as a fix card he taps Run on.',
  ].join('\n')
}

/** Who answers his message straight instead of the chair: everyone in the room for Go round, else the members he @named. */
export function straightTo(room, text) {
  if (text === GO_ROUND) return [room.chair, ...room.members]
  const named = [...text.matchAll(/(?<!\w)@(\w+)/g)].map(([, n]) => AGENTS.find((a) => a.name.toLowerCase() === n.toLowerCase())?.id)
  return [...new Set(named)].filter((id) => id && room.members.includes(id))
}

/** What a member asked straight is told: the room, its last turns, and his message or the go round. */
export function straightAsk(room, agent, text, turns) {
  const others = [room.chair, ...room.members].filter((id) => id !== agent).map(nameOf)
  const so = roomSoFar(turns)
  const round = text === GO_ROUND
  return [
    round
      ? `Go round in the "${room.name}" meeting room on AnhTuan's screen: he asks each one here for one line. Give yours, one or two sentences on where your part stands, and nothing else: no list, no card, no block.`
      : `AnhTuan asks you straight in the "${room.name}" meeting room on AnhTuan's screen. Answer him yourself, in a few lines.`,
    `${agent === room.chair ? 'You chair it.' : `${nameOf(room.chair)} chairs it.`}${others.length ? ` With you in it: ${others.join(', ')}.` : ''}`,
    so && `The room so far:\n${so}`,
    !round && `His message:\n${text}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}
