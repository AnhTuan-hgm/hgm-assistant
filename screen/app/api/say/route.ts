import fs from 'node:fs'
import { NextResponse } from 'next/server'
import { getBrain } from '@/lib/brain.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { uploadPath } from '@/lib/media.mjs'
import { queueSent } from '@/lib/queue.mjs'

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
  const { session, text = '', media = [], queued } = body as { session?: string; text?: string; media?: unknown; queued?: { agent?: unknown; id?: unknown } }
  const brain = session ? getBrain(session) : null
  if (!brain) return NextResponse.json({ error: 'no such session' }, { status: 404 })
  // Upload ids from /api/upload; each must name a file that exists, so a message cannot point the brain anywhere else.
  const ids = Array.isArray(media) ? media : []
  const known = (id: unknown) => {
    const file = uploadPath(id)
    return file !== null && fs.existsSync(file)
  }
  if (ids.length > 10 || !ids.every(known)) return NextResponse.json({ error: 'unknown attachment' }, { status: 400 })
  if (typeof text !== 'string' || (!text.trim() && !ids.length)) return NextResponse.json({ error: 'empty text' }, { status: 400 })
  let later = false // it waits for the reply in flight to end (lib/brain.mjs ask)
  try {
    later = brain.ask(text.trim(), { media: ids as string[] }) === true
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 })
  }
  // a queue item he sent with its drag or arrow (app/page.tsx sendQueued): in progress here until its work ends, and back
  // in his queue if it fails (lib/queue.mjs). The message went either way.
  if (queued && typeof queued.agent === 'string' && typeof queued.id === 'string') {
    try {
      queueSent(queued.agent, queued.id, brain)
    } catch (e) {
      console.error('[queue]', (e as Error).message)
    }
  }
  return NextResponse.json({ ok: true, later })
}
