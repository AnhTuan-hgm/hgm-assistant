import { NextResponse } from 'next/server'
import { agentOf } from '@/lib/agents.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { refreshState, startRefresh } from '@/lib/refresh.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Refresh on an agent's screen (lib/refresh.mjs). GET `?agent=` says where theirs stands; POST `{ agent }` is his tap,
 * which starts one unless one runs. Both answer at once with `{ at, changed, error, running, since }`; the page asks again
 * while it runs (a long request would hit the tunnel's 100 s limit, as for lib/ideas.mjs).
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const agent = new URL(req.url).searchParams.get('agent') ?? ''
  if (!agentOf(agent)) return NextResponse.json({ error: 'unknown agent' }, { status: 400 })
  return NextResponse.json(refreshState(agent))
}

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const { agent } = await req.json().catch(() => ({}))
  const state = startRefresh(agent)
  if (!state) return NextResponse.json({ error: 'unknown agent' }, { status: 400 })
  return NextResponse.json(state)
}
