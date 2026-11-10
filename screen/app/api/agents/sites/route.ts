import { NextResponse } from 'next/server'
import { agentOf } from '@/lib/agents.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { sitesOf } from '@/lib/sites.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * The websites an agent looks after (lib/sites.mjs sitesOf), for their page on the AI page: a developer's own, Leo's
 * the ones of Luke and Mike, whom he leads; none for anyone else.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const a = agentOf(new URL(req.url).searchParams.get('agent') ?? '')
  if (!a) return NextResponse.json({ error: 'unknown agent' }, { status: 400 })
  const devs = a.id === 'leo' ? ['Luke', 'Mike'] : [a.name]
  return NextResponse.json({ sites: devs.flatMap((d) => sitesOf(d)) })
}
