import { NextResponse } from 'next/server'
import { listGroups } from '@/lib/groups.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { canCall, endCall, interruptCall, sayOnCall, startCall } from '@/lib/call.mjs'

export const runtime = 'nodejs'

/** Start a warm call, or stream one spoken reply. Its id keeps delayed requests out of a newer call. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const { agent, text, id, lang, turnId, group, chat } = ((await req.json().catch(() => null)) ?? {}) as {
    agent?: unknown; text?: unknown; id?: unknown; lang?: unknown; turnId?: unknown; group?: unknown; chat?: unknown
  }
  if (typeof agent !== 'string' || !canCall(agent)) return NextResponse.json({ error: 'no call with that agent' }, { status: 400 })
  if (text === undefined) {
    const groupId = (typeof group === 'string' && group) || (typeof chat === 'string' ? listGroups().find((g) => g.chatIds.includes(chat))?.id : '') || ''
    return NextResponse.json({ ok: true, id: startCall(agent, undefined, groupId) })
  }
  if (typeof text !== 'string' || !text.trim() || text.length > 2000) return NextResponse.json({ error: 'text must be 1 to 2000 characters' }, { status: 400 })
  if (typeof id !== 'string' || !id) return NextResponse.json({ error: 'call id required' }, { status: 400 })
  try {
    const stream = sayOnCall(agent, text.trim(), undefined, { id, lang: lang === 'vi' ? 'vi' : 'en', turnId: typeof turnId === 'string' ? turnId : '' })
    return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 })
  }
}

export async function DELETE(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const id = new URL(req.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'call id required' }, { status: 400 })
  endCall(id)
  return NextResponse.json({ ok: true })
}

/** Talk-over stops a pending lookup too, with no handover after he has interrupted it. */
export async function PATCH(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const { id, turnId } = (await req.json().catch(() => null)) ?? {}
  if (typeof id !== 'string' || !id) return NextResponse.json({ error: 'call id required' }, { status: 400 })
  interruptCall(id, typeof turnId === 'string' ? turnId : undefined)
  return NextResponse.json({ ok: true })
}
