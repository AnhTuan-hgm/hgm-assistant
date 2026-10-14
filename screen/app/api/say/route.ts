import { NextResponse } from 'next/server'
import { getBrain } from '@/lib/brain.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  let body: unknown
  try {
    body = await req.json()
  } catch {
    body = undefined
  }
  if (typeof body !== 'object' || body === null) return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  const { session, text } = body as { session?: string; text?: string }
  const brain = session ? getBrain(session) : null
  if (!brain) return NextResponse.json({ error: 'no such session' }, { status: 404 })
  if (typeof text !== 'string' || !text.trim()) return NextResponse.json({ error: 'empty text' }, { status: 400 })
  try {
    brain.ask(text.trim())
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 })
  }
  return NextResponse.json({ ok: true })
}
