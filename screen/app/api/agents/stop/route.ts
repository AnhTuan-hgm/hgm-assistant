import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { agentOf } from '@/lib/agents.mjs'
import { haltAgent } from '@/lib/brain.mjs'
import { setStopped, stoppedAgents } from '@/lib/stop.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The stopped agents (lib/stop.mjs): { stopped: { <agent>: when } }. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ stopped: stoppedAgents() })
}

/**
 * His Stop (`on`) or Start on an agent's chat: Stop ends the turns they run now and their loop work until Start
 * (lib/stop.mjs, lib/brain.mjs haltAgent). JSON only, like the other writes.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const { agent, on } = await req.json().catch(() => ({}))
  if (typeof agent !== 'string' || !agentOf(agent) || typeof on !== 'boolean') return NextResponse.json({ error: 'agent and on are required' }, { status: 400 })
  const stopped = setStopped(agent, on)
  const ended = on ? haltAgent(agent) : 0
  return NextResponse.json({ stopped, ended })
}
