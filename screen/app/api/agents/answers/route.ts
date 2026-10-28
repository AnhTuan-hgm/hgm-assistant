import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { deleteAnswer, listAnswers } from '@/lib/answers.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** His answer book (lib/answers.mjs), newest first, for the AI page. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ answers: listAnswers() })
}

/** `{ id }` (JSON only, like the other writes): his delete on an entry. */
export async function DELETE(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = (await req.json().catch(() => null)) as { id?: unknown } | null
  if (typeof b?.id !== 'string' || !/^[0-9a-f]{12}$/.test(b.id)) return NextResponse.json({ error: 'an entry id' }, { status: 400 })
  return NextResponse.json({ ok: deleteAnswer(b.id) })
}
