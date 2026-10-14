import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** @typedef {{ id: string, name: string, chatIds: string[] }} Group */

/** One small file beside the chats folder; read per call so tests can point it elsewhere. */
const file = () => process.env.GROUPS_FILE ?? path.join(os.homedir(), '.hgm-screen', 'groups.json')

/** Whitespace collapsed, cut to 40 characters; empty becomes "New group". */
const clean = (name) => (typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, 40) : '') || 'New group'

/** In sidebar order. A missing or unreadable file is no groups. */
export function listGroups() {
  try {
    const groups = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return Array.isArray(groups) ? groups : []
  } catch {
    return []
  }
}

/** Temp file then rename, like chats.mjs. */
function save(groups) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(groups), { mode: 0o600 })
  fs.renameSync(tmp, file())
  return groups
}

export function createGroup(name) {
  const group = { id: crypto.randomUUID(), name: clean(name), chatIds: [] }
  save([...listGroups(), group])
  return group
}

/** The renamed group, or null for an unknown id. */
export function renameGroup(id, name) {
  const groups = listGroups()
  const group = groups.find((g) => g.id === id)
  if (!group) return null
  group.name = clean(name)
  save(groups)
  return group
}

/** Puts a chat in one group, or in none when groupId is null. Null for an unknown group. */
export function moveChat(chatId, groupId) {
  if (typeof chatId !== 'string') return null
  const groups = listGroups().map((g) => ({ ...g, chatIds: g.chatIds.filter((c) => c !== chatId) }))
  const target = groups.find((g) => g.id === groupId)
  if (groupId !== null && !target) return null
  target?.chatIds.push(chatId)
  return save(groups)
}
