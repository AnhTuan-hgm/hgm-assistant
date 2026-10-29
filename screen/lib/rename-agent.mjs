import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { getChat, listChats, saveChat } from './chats.mjs'

/**
 * Ethan became Mike and Luke Henry the day they joined (AnhTuan, 2026-10-29: "Change Ethan to Mike", "change name: Luke to
 * Henry"). What the screen kept under an
 * agent's old id moves to the new one when the server starts (instrumentation.ts): their chats, his queue and the order
 * he dragged for them, their Work chat (lib/work.mjs) and their reports to Sophia. Run again, it finds nothing to move.
 * Lines for the log, one per thing moved.
 */
// ponytail: checks at every start; delete it, and its call, once a restart has carried any old "ethan" and "luke" state over.
const kept = (env, name) => process.env[env] ?? path.join(os.homedir(), '.hgm-screen', name)

/** `change` edits the parsed file and says whether it did; only then is it written, temp file then rename. */
function edit(file, change) {
  let data
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return false
  }
  if (!change(data)) return false
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file)
  return true
}

/** The new id takes the old one's entry; it has none of its own yet, as the agent did not exist under it. */
function moveKey(obj, from, to) {
  if (!obj || typeof obj !== 'object' || !Object.hasOwn(obj, from)) return false
  obj[to] ??= obj[from]
  delete obj[from]
  return true
}

export function renameAgent(from, to) {
  const moved = []
  for (const { id, agent } of listChats()) {
    if (agent !== from) continue
    saveChat({ ...getChat(id), agent: to })
    moved.push(`chat ${id}`)
  }
  if (edit(kept('QUEUE_FILE', 'queue.json'), (q) => moveKey(q, from, to))) moved.push('queue')
  if (edit(kept('ORDER_FILE', 'order.json'), (o) => moveKey(o, from, to))) moved.push('order')
  if (edit(kept('WORK_FILE', 'work.json'), (w) => moveKey(w?.chats, from, to))) moved.push('Work chat')
  const reported = (list) => {
    const theirs = Array.isArray(list) ? list.filter((r) => r?.agent === from) : []
    for (const r of theirs) r.agent = to
    return theirs.length > 0
  }
  if (edit(kept('REPORTS_FILE', 'reports.json'), reported)) moved.push('reports')
  return moved
}
