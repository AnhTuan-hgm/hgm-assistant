import { NextResponse } from 'next/server'
import { addDoc, docsOf, hasDocs, removeDoc } from '@/lib/docs.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * An agent's documents (lib/docs.mjs), for their page on the AI page, or with `agent` "all" the team files every agent
 * reads. GET `?agent=`; POST `{ agent, id, name }` gives them an upload he made through app/api/upload; DELETE
 * `{ agent, id }` takes one off their list. Each answers `{ docs }`.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const agent = new URL(req.url).searchParams.get('agent') ?? ''
  if (!hasDocs(agent)) return NextResponse.json({ error: 'unknown agent' }, { status: 400 })
  return NextResponse.json({ docs: docsOf(agent) })
}

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const { agent, id, name } = await req.json().catch(() => ({}))
  const docs = addDoc(agent, { id, name })
  if (!docs) return NextResponse.json({ error: 'unknown agent or upload' }, { status: 400 })
  return NextResponse.json({ docs })
}

export async function DELETE(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const { agent, id } = await req.json().catch(() => ({}))
  if (!hasDocs(agent) || typeof id !== 'string') return NextResponse.json({ error: 'unknown agent' }, { status: 400 })
  return NextResponse.json({ docs: removeDoc(agent, id) })
}
