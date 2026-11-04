import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * Stop an agent (AnhTuan's Stop button on the agent's chat, 2026-11-04: "stop emma" said stopped, yet Emma kept posting
 * Chat checks). A stopped agent runs no turn of their own and no loop work (lib/work.mjs, lib/emma.mjs, lib/queue.mjs,
 * lib/loop.mjs) until Start. Kept on disk, so a server restart keeps it.
 */
const file = () => process.env.STOP_FILE ?? path.join(os.homedir(), '.hgm-screen', 'stopped.json')

/** The stopped agents, id to when each was stopped; {} when none. */
export function stoppedAgents() {
  try {
    const { agents } = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return agents && typeof agents === 'object' ? agents : {}
  } catch {
    return {}
  }
}

export const isStopped = (agent) => Boolean(agent) && Object.hasOwn(stoppedAgents(), agent)

/** Stop (`on`) or Start an agent; returns the stopped agents. Temp file then rename, like pause.mjs. */
export function setStopped(agent, on, now = Date.now()) {
  const agents = stoppedAgents()
  if (on) agents[agent] = new Date(now).toISOString()
  else delete agents[agent]
  fs.mkdirSync(path.dirname(file()), { recursive: true })
  const tmp = `${file()}.tmp`
  fs.writeFileSync(tmp, JSON.stringify({ agents }))
  fs.renameSync(tmp, file())
  return agents
}
