import { NextResponse } from 'next/server'
import { agentOf } from '@/lib/agents.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { linksOf, removeLink } from '@/lib/links.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * The links an agent kept for themself (lib/links.mjs), on their Links tab after settings.json's. GET `?agent=`; DELETE
 * `{ agent, url }` is his ×, which takes one off for good. Each answers `{ links }`.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const agent = new URL(req.url).searchParams.get('agent') ?? ''
  if (!agentOf(agent)) return NextResponse.json({ error: 'unknown agent' }, { status: 400 })
  return NextResponse.json({ links: linksOf(agent) })
}

export async function DELETE(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const { agent, url } = await req.json().catch(() => ({}))
  const links = removeLink(agent, url)
  if (!links) return NextResponse.json({ error: 'unknown agent or link' }, { status: 400 })
  return NextResponse.json({ links })
}
