import fs from 'node:fs'
import path from 'node:path'
import { TZ, dataPath } from './settings.mjs'

/**
 * Lines he took off a to-do himself (AnhTuan's Loom, 2026-10-28: "control of the to-do list ... the check button ... the
 * delete icon to remove a task from Emma, for anyone"): one small file of keys, with when and what the line said, so a
 * line he put away stays away on every list (his to-do, each agent's on the AI page, the team's own work), and Emma is
 * told what he already handled. Keys are the lists' own: `asana:<gid>`, `emma:<space>:<when>` (lib/agents.mjs emmaKey;
 * `<what>` when she gave no time, and in keys put away before 2026-10-31),
 * `<chat>-n<i>` and `<chat>-card-<card id>` (lib/todo.mjs; `<chat>-card` until 2026-11-11), `team:<space>`,
 * `idea:<title>`, `report:<id>`, `review:<PR url>` (the Review list's ×, lib/review.mjs).
 */
const file = () => process.env.DISMISSED_FILE ?? dataPath('dismissed.json')
// ponytail: a put-away line is forgotten after 14 days; an Asana task he ticked done has left Asana's list by then.
const KEEP_MS = 14 * 24 * 3600_000

function read() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return kept && typeof kept === 'object' ? kept : {}
  } catch {
    return {}
  }
}

/**
 * Put a line away, `done` when he ticked it rather than removed it; old ones are dropped on the way. `note`: why it went
 * without his tick, shown under it in Done (alreadyDone).
 */
export function dismiss(key, text = '', now = Date.now(), done = false, note = '') {
  if (typeof key !== 'string' || !key || key.length > 400) throw new Error('a key of 1 to 400 characters')
  const kept = Object.fromEntries(Object.entries(read()).filter(([, v]) => now - Date.parse(v.at) < KEEP_MS))
  kept[key] = { at: new Date(now).toISOString(), text: String(text).slice(0, 300), ...(done && { done: true }), ...(note && { note: String(note).slice(0, 200) }) }
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(kept, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

/** The lines he ticked done, with their key and when, for his work summary (lib/summary.mjs) and Done (lib/todo.mjs). */
export const doneLines = () =>
  Object.entries(read())
    .filter(([, v]) => v.done)
    .map(([key, v]) => ({ key, ...v }))

const day = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: TZ })

/** A time as his lines say it, "1:42 PM", with the weekday when it was not today ("Mon 9:05 PM"). */
export const timeOf = (at, now = Date.now()) =>
  new Date(at).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', ...(day(at) !== day(now) && { weekday: 'short' }) })

/**
 * The note on a line that went to Done because it was already done (his Send, app/api/chat-send; Sophia's Refresh,
 * lib/already.mjs): "Already done 1:42 PM, AnhTuan sent Leshan his yes", with the weekday when it was not today.
 */
export function alreadyDone(at, what, now = Date.now()) {
  return `Already done ${timeOf(at, now)}, ${what}`
}

/** The keys of the lines he put away. */
export const dismissedKeys = () => new Set(Object.keys(read()))

/** What the put-away lines whose key starts with `prefix` said, for telling Emma (lib/emma.mjs watchPrompt). */
export const handled = (prefix) =>
  Object.entries(read())
    .filter(([k, v]) => k.startsWith(prefix) && v.text)
    .map(([, v]) => v.text)
