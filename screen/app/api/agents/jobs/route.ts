import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { WORKERS, agentJobs } from '@/lib/work.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * What was handed to a developer from any chat, and what they or Emma worked on by themselves with where each stands
 * (lib/work.mjs), for the AI page.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const agent = new URL(req.url).searchParams.get('agent') ?? ''
  if (!WORKERS.includes(agent)) return NextResponse.json({ error: `agent must be one of ${WORKERS.join(', ')}` }, { status: 400 })
  return NextResponse.json(agentJobs(agent))
}
