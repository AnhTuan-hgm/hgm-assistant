import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { SPACE } from './gchat.mjs'

/**
 * The Chat view's sections, like AnhTuan's own Google Chat sidebar (Clients, Group Discussion, GM + AM + MA, ...).
 * The screen keeps them itself: Google's sections API needs a scope the sign-in does not have (403, 2026-10-16).
 * A section's spaceIds are its order in the list. Hidden is a fixed last section for spaces he does not want to see.
 * @typedef {{ id: string, name: string, spaceIds: string[] }} Section
 */
export const HIDDEN = 'hidden'

/** Read per call so tests can point it elsewhere. */
const file = () => process.env.SECTIONS_FILE ?? path.join(os.homedir(), '.hgm-screen', 'gchat-sections.json')

/** Whitespace collapsed, cut to 40 characters; empty becomes "New section". */
const clean = (name) => (typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, 40) : '') || 'New section'

/** In list order, Hidden always last. A missing or unreadable file is no sections. */
export function listSections() {
  let list = []
  try {
    const read = JSON.parse(fs.readFileSync(file(), 'utf8'))
    if (Array.isArray(read)) list = read
  } catch {}
  const hidden = list.find((s) => s.id === HIDDEN) ?? { id: HIDDEN, name: 'Hidden', spaceIds: [] }
  return [...list.filter((s) => s.id !== HIDDEN), { ...hidden, name: 'Hidden' }]
}

/** Temp file then rename, like groups.mjs. Returns what it saved. */
function save(sections) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(sections), { mode: 0o600 })
  fs.renameSync(tmp, file())
  return sections
}

/** A new empty section at the end, above Hidden. */
export function createSection(name) {
  const sections = listSections()
  sections.splice(-1, 0, { id: crypto.randomUUID(), name: clean(name), spaceIds: [] })
  return save(sections)
}

/** Null for an unknown id or Hidden, which keeps its name. */
export function renameSection(id, name) {
  const sections = listSections()
  const section = sections.find((s) => s.id === id)
  if (!section || id === HIDDEN) return null
  section.name = clean(name)
  return save(sections)
}

/** Just before `target`, or just after it with `after`. Hidden stays last: null when either is Hidden or unknown. */
export function moveSection(id, target, after = false) {
  const sections = listSections()
  const moving = sections.find((s) => s.id === id)
  if (!moving || id === target || id === HIDDEN || target === HIDDEN || !sections.some((s) => s.id === target)) return null
  const rest = sections.filter((s) => s.id !== id)
  rest.splice(rest.findIndex((s) => s.id === target) + (after ? 1 : 0), 0, moving)
  return save(rest)
}

/** Its spaces go back to Other. Null for an unknown id or Hidden. */
export function deleteSection(id) {
  const sections = listSections()
  if (id === HIDDEN || !sections.some((s) => s.id === id)) return null
  return save(sections.filter((s) => s.id !== id))
}

/**
 * Puts a space in one section (Hidden too), or in none when sectionId is null: just before `target`, or just after it
 * with `after`, when that space is in the section, and at the top otherwise. Null for an unknown section or a bad id.
 * @param {string} spaceId
 * @param {string | null} sectionId
 * @param {string | null} [target]
 * @param {boolean} [after]
 */
export function placeSpace(spaceId, sectionId, target = null, after = false) {
  if (typeof spaceId !== 'string' || !SPACE.test(spaceId)) return null
  if (target === spaceId) return listSections() // dropped on itself: nothing moves
  const sections = listSections().map((s) => ({ ...s, spaceIds: s.spaceIds.filter((x) => x !== spaceId) }))
  const section = sections.find((s) => s.id === sectionId)
  if (sectionId !== null && !section) return null
  if (section) {
    const at = section.spaceIds.indexOf(target)
    section.spaceIds.splice(at < 0 ? 0 : at + (after ? 1 : 0), 0, spaceId)
  }
  return save(sections)
}
