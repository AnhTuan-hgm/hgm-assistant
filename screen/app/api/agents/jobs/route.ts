import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { agentJobs } from '@/lib/work.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** What was handed to Lucas or Leo from any chat and what they worked on by themselves (lib/work.mjs), for the AI page. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const agent = new URL(req.url).searchParams.get('agent') ?? ''
  if (agent !== 'leo' && agent !== 'lucas') return NextResponse.json({ error: 'agent must be leo or lucas' }, { status: 400 })
  return NextResponse.json(agentJobs(agent))
}
