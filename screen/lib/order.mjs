import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { agentOf } from './agents.mjs'

/**
 * The order he dragged each agent's lines into on the AI page (AnhTuan's Loom, 2026-10-28, "Drag and Drop To-Do List
 * Confusion": "I just drag it ... so Leo will know that okay this is top priority"): per agent, the keys of their
 * Handed to and To-do lines (lib/dismissed.mjs names them), top first. The page shows them so (lib/agents.mjs inOrder)
 * and lib/work.mjs takes the agent's top line first.
 */
const file = () => process.env.ORDER_FILE ?? path.join(os.homedir(), '.hgm-screen', 'order.json')

/** Every agent's order; {} before he drags a line. */
export function readOrder() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return kept && typeof kept === 'object' ? kept : {}
  } catch {
    return {}
  }
}

/** One agent's order, top first. */
export function orderOf(agent) {
  const keys = readOrder()[agent]
  return Array.isArray(keys) ? keys : []
}

/** His drop: this agent's lines in their new order, which replaces the last one. */
export function setOrder(agent, keys) {
  if (!agentOf(agent)) throw new Error('unknown agent')
  if (!Array.isArray(keys) || keys.length > 300 || !keys.every((k) => typeof k === 'string' && k && k.length <= 400)) {
    throw new Error('keys: up to 300 strings of 1 to 400 characters')
  }
  const all = { ...readOrder(), [agent]: keys }
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file())
}
