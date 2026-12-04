import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { canCall, endCall, sayOnCall, startCall } from '@/lib/call.mjs'

export const runtime = 'nodejs'

/** A voice call with an agent (lib/call.mjs): no text starts it warm, text is what he said and the reply streams back. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const { agent, text } = ((await req.json().catch(() => null)) ?? {}) as { agent?: unknown; text?: unknown }
  if (typeof agent !== 'string' || !canCall(agent)) return NextResponse.json({ error: 'no call with that agent' }, { status: 400 })
  if (text === undefined) {
    startCall(agent)
    return NextResponse.json({ ok: true })
  }
  if (typeof text !== 'string' || !text.trim() || text.length > 2000) return NextResponse.json({ error: 'text must be 1 to 2000 characters' }, { status: 400 })
  return new Response(sayOnCall(agent, text.trim()), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })
}

export async function DELETE(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  endCall()
  return NextResponse.json({ ok: true })
}
