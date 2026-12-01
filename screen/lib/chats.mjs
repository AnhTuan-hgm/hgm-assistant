import fs from 'node:fs'
import path from 'node:path'
import { dataPath } from './settings.mjs'

/** @typedef {{ id: string, title: string, createdAt: string, updatedAt: string, claudeSessionId: string, turns: { role: 'you' | 'assistant', text: string }[], agent?: string, pinned?: boolean }} Chat */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** Transcripts can hold email and task content, so they live outside the repo. Read per call so tests can point it elsewhere. */
const dir = () => process.env.CHATS_DIR ?? dataPath('chats')
const file = (id) => path.join(dir(), `${id}.json`)

export const newChatId = () => crypto.randomUUID()

/** The first message, whitespace collapsed, cut to 60 characters. */
export function titleFor(text) {
  const s = text.replace(/\s+/g, ' ').trim()
  return s.length > 60 ? `${s.slice(0, 59).trimEnd()}…` : s
}

/** Newest first. Unreadable files are skipped, not fatal. */
// ponytail: reads every file per call; an index file once there are thousands of chats.
export function listChats() {
  let names
  try {
    names = fs.readdirSync(dir())
  } catch {
    return []
  }
  const chats = []
  for (const name of names) {
    const chat = name.endsWith('.json') ? getChat(name.slice(0, -'.json'.length)) : null
    if (chat) chats.push({ id: chat.id, title: chat.title, updatedAt: chat.updatedAt, ...(chat.agent && { agent: chat.agent }), ...(chat.pinned && { pinned: true }) })
  }
  return chats.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/** The chat, or null for an unknown or malformed id: only a UUID ever becomes a path. */
export function getChat(id) {
  if (typeof id !== 'string' || !UUID.test(id)) return null
  try {
    return JSON.parse(fs.readFileSync(file(id), 'utf8'))
  } catch {
    return null
  }
}

/** Temp file then rename, so a crash mid-write never leaves half a chat. */
export function saveChat(chat) {
  if (!UUID.test(chat.id)) throw new Error(`bad chat id: ${chat.id}`)
  fs.mkdirSync(dir(), { recursive: true, mode: 0o700 })
  const tmp = `${file(chat.id)}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(chat), { mode: 0o600 })
  fs.renameSync(tmp, file(chat.id))
}

/**
 * The part of a sidebar edit that may touch a chat: a non-empty title, cut like any title, and whether he pinned it to the
 * top of its agent's chats (components/agent-orbit.tsx; lib/team-calendar.mjs chatSections).
 */
export function cleanPatch(patch) {
  const out = {}
  if (typeof patch?.title === 'string' && titleFor(patch.title)) out.title = titleFor(patch.title)
  if (typeof patch?.pinned === 'boolean') out.pinned = patch.pinned
  return out
}

/** Rename or pin a saved chat; its order (updatedAt) stays. Null for an unknown chat. */
export function updateChat(id, patch) {
  const chat = getChat(id)
  if (!chat) return null
  Object.assign(chat, cleanPatch(patch))
  saveChat(chat)
  return chat
}

// The chat the daily loop posts in (lib/loop.mjs): its id in a file next to the chats, not a .json, so listChats skips it.
const pointer = () => path.join(dir(), 'daily')

/** The id of the Daily chat, or '' when none was made yet. The chat itself may since have been deleted: check getChat. */
export function dailyChatId() {
  try {
    return fs.readFileSync(pointer(), 'utf8').trim()
  } catch {
    return ''
  }
}

export function setDailyChatId(id) {
  if (!UUID.test(id)) throw new Error(`bad chat id: ${id}`)
  fs.mkdirSync(dir(), { recursive: true, mode: 0o700 })
  fs.writeFileSync(pointer(), id, { mode: 0o600 })
}

/** Remove a saved chat for good. False when there was no such chat. */
export function deleteChat(id) {
  if (typeof id !== 'string' || !UUID.test(id)) return false
  try {
    fs.unlinkSync(file(id))
    return true
  } catch {
    return false
  }
}
