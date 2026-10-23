import { NextResponse } from 'next/server'
import { react } from '@/lib/gchat.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'

/**
 * `{ message, emoji }`: AnhTuan tapped one of the screen's emoji under a Google Chat message (AnhTuan's Loom, 2026-10-23);
 * it goes on the message as his reaction. Like his own Send (app/api/gchat/send), the brain cannot use it. JSON only, so
 * another site cannot post a form here.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = (await req.json().catch(() => null)) as { message?: unknown; emoji?: unknown } | null
  try {
    await react(b?.message, b?.emoji)
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = (err as Error).message
    return NextResponse.json({ error: message }, { status: message.startsWith('not ') ? 400 : 424 })
  }
}
