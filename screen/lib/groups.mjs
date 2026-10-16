import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** @typedef {{ id: string, name: string, starred?: boolean, color?: string, chatIds: string[] }} Group */

/** Figma's folder colours (its picker, measured 2026-10-14), in its order. */
export const FOLDER_COLORS = ['slate', 'lavender', 'violet', 'sage', 'pink', 'yellow', 'peach', 'sky']
// The first palette's names, read as their nearest Figma colour; anything else, or no colour, is slate.
const OLD_COLORS = { gray: 'slate', red: 'pink', orange: 'peach', green: 'sage', blue: 'sky', purple: 'violet' }
const colorOf = (c) => (FOLDER_COLORS.includes(c) ? c : (OLD_COLORS[c] ?? 'slate'))

/** One small file beside the chats folder; read per call so tests can point it elsewhere. */
const file = () => process.env.GROUPS_FILE ?? path.join(os.homedir(), '.hgm-screen', 'groups.json')

/** Whitespace collapsed, cut to 40 characters; empty becomes "New group". */
const clean = (name) => (typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, 40) : '') || 'New group'

/** In sidebar order. A missing or unreadable file is no groups. */
export function listGroups() {
  try {
    const groups = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return Array.isArray(groups) ? groups.map((g) => ({ ...g, color: colorOf(g.color) })) : []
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
  const group = { id: crypto.randomUUID(), name: clean(name), starred: false, color: 'slate', chatIds: [] }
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

/**
 * Moves a group to just before `target`, or just after it with `after`. The sidebar lists groups in the file's order,
 * so this is how a drag reorders them. Null when either id is unknown or they are the same group.
 */
export function moveGroup(id, target, after = false) {
  const groups = listGroups()
  const moving = groups.find((g) => g.id === id)
  if (!moving || id === target || !groups.some((g) => g.id === target)) return null
  const rest = groups.filter((g) => g.id !== id)
  rest.splice(rest.findIndex((g) => g.id === target) + (after ? 1 : 0), 0, moving)
  return save(rest)
}

/**
 * Puts a chat in one group, or in none when groupId is null. A group's chatIds are its order in the sidebar (AnhTuan,
 * 2026-10-16: "Stay on 30a before Parker Reserve"): the chat goes just before `target`, or just after it with `after`,
 * when that chat is in the group, and at the top otherwise. Null for an unknown group.
 * @param {string} chatId
 * @param {string | null} groupId
 * @param {string | null} [target]
 * @param {boolean} [after]
 */
export function moveChat(chatId, groupId, target = null, after = false) {
  if (typeof chatId !== 'string') return null
  if (target === chatId) return listGroups() // dropped on itself: nothing moves
  const groups = listGroups().map((g) => ({ ...g, chatIds: g.chatIds.filter((c) => c !== chatId) }))
  const group = groups.find((g) => g.id === groupId)
  if (groupId !== null && !group) return null
  if (group) {
    const at = group.chatIds.indexOf(target)
    group.chatIds.splice(at < 0 ? 0 : at + (after ? 1 : 0), 0, chatId)
  }
  return save(groups)
}

/** Star or unstar a group; starred ones sit in the sidebar's Starred section. Null for an unknown id. */
export function setStarred(id, starred) {
  const groups = listGroups()
  const group = groups.find((g) => g.id === id)
  if (!group) return null
  group.starred = starred === true
  save(groups)
  return group
}

/** Remove a group; its chats are not touched and simply become ungrouped. False for an unknown id. */
export function deleteGroup(id) {
  const groups = listGroups()
  if (!groups.some((g) => g.id === id)) return false
  save(groups.filter((g) => g.id !== id))
  return true
}

/** Give a group one of FOLDER_COLORS. Null for an unknown id or any other colour. */
export function setColor(id, color) {
  if (!FOLDER_COLORS.includes(color)) return null
  const groups = listGroups()
  const group = groups.find((g) => g.id === id)
  if (!group) return null
  group.color = color
  save(groups)
  return group
}
