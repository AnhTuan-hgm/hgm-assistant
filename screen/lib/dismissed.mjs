import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * Lines he took off a to-do himself (AnhTuan's Loom, 2026-10-28: "control of the to-do list ... the check button ... the
 * delete icon to remove a task from Emma, for anyone"): one small file of keys, with when and what the line said, so a
 * line he put away stays away on every list (his to-do, each agent's on the AI page, the team's own work), and Emma is
 * told what he already handled. Keys are the lists' own: `asana:<gid>`, `emma:<space>:<when>` (lib/agents.mjs emmaKey;
 * `<what>` when she gave no time, and in keys put away before 2026-10-31),
 * `<chat>-n<i>` and `<chat>-card` (lib/todo.mjs), `team:<space>`, `idea:<title>`, `report:<id>`.
 */
const file = () => process.env.DISMISSED_FILE ?? path.join(os.homedir(), '.hgm-screen', 'dismissed.json')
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

/** Put a line away, `done` when he ticked it rather than removed it; old ones are dropped on the way. */
export function dismiss(key, text = '', now = Date.now(), done = false) {
  if (typeof key !== 'string' || !key || key.length > 400) throw new Error('a key of 1 to 400 characters')
  const kept = Object.fromEntries(Object.entries(read()).filter(([, v]) => now - Date.parse(v.at) < KEEP_MS))
  kept[key] = { at: new Date(now).toISOString(), text: String(text).slice(0, 300), ...(done && { done: true }) }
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

/** The keys of the lines he put away. */
export const dismissedKeys = () => new Set(Object.keys(read()))

/** What the put-away lines whose key starts with `prefix` said, for telling Emma (lib/emma.mjs watchPrompt). */
export const handled = (prefix) =>
  Object.entries(read())
    .filter(([k, v]) => k.startsWith(prefix) && v.text)
    .map(([, v]) => v.text)
