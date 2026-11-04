import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { budgetOf, setCap } from '@/lib/turn-budget.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Today's turn budget of one agent (lib/turn-budget.mjs): `?agent=<id>`. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const agent = new URL(req.url).searchParams.get('agent') ?? ''
  if (!agent) return NextResponse.json({ error: 'agent is required' }, { status: 400 })
  return NextResponse.json(budgetOf(agent))
}

/** His raise for today: `{ agent, cap }` (JSON only, like the other writes). The cap goes back to 20 tomorrow. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const body = await req.json().catch(() => null)
  const agent = typeof body?.agent === 'string' ? body.agent : ''
  if (!agent) return NextResponse.json({ error: 'agent is required' }, { status: 400 })
  try {
    return NextResponse.json(setCap(agent, Number(body?.cap)))
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 })
  }
}
