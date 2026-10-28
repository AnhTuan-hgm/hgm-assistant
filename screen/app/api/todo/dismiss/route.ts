import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { dismiss, dismissedKeys } from '@/lib/dismissed.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The keys of the to-do lines he put away (lib/dismissed.mjs), for the lists the page builds itself (the AI page). */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ keys: [...dismissedKeys()] })
}

/** `{ key, text, done }` (JSON only): his tap on a line's tick (`done`) or cross puts it away on every list. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = (await req.json().catch(() => null)) as { key?: unknown; text?: unknown; done?: unknown } | null
  try {
    dismiss(b?.key, typeof b?.text === 'string' ? b.text : '', Date.now(), b?.done === true)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 })
  }
}
