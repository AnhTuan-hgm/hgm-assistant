import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { addToQueue, orderQueue, queueOf, removeFromQueue } from '@/lib/queue.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** `?agent=`: his queue for that agent (lib/queue.mjs), top first. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ items: queueOf(new URL(req.url).searchParams.get('agent') ?? '') })
}

/** `{ agent, text, files, chat }`: an item he dropped under their chat. */
export async function POST(req: Request) {
  return write(req, (b) => addToQueue(b.agent, { text: b.text, files: b.files, chat: b.chat }))
}

/** `{ agent, ids }`: his drag, the items in their new order. */
export async function PUT(req: Request) {
  return write(req, (b) => orderQueue(b.agent, b.ids))
}

/** `{ agent, id }`: his cross on an item. */
export async function DELETE(req: Request) {
  return write(req, (b) => removeFromQueue(b.agent, b.id))
}

// JSON only, like the other writes; answers the agent's queue as it now stands.
async function write(req: Request, change: (b: Record<string, never>) => unknown) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'bad body' }, { status: 400 })
  try {
    return NextResponse.json({ items: change(b) })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 })
  }
}
