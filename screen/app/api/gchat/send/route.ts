import { NextResponse } from 'next/server'
import { postMessage } from '@/lib/gchat.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { MAX_TEXT } from '@/lib/proposal.mjs'

export const runtime = 'nodejs'

const SPACE = /^spaces\/[A-Za-z0-9_-]+$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/**
 * `{ space, text, requestId }`: post what AnhTuan typed in the Chat view's reply box (app/gchat), as him. The second way a
 * message leaves the hub, beside his tap on a brain's draft card (app/api/chat-send); the brain can use neither. JSON
 * only, so another site cannot send a form here; requestId makes a double tap post once.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = (await req.json().catch(() => null)) as { space?: unknown; text?: unknown; requestId?: unknown } | null
  const space = typeof b?.space === 'string' ? b.space : ''
  const text = typeof b?.text === 'string' ? b.text.trim() : ''
  const requestId = typeof b?.requestId === 'string' ? b.requestId : ''
  if (!SPACE.test(space) || !UUID.test(requestId)) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  if (!text || text.length > MAX_TEXT) return NextResponse.json({ error: `1 to ${MAX_TEXT} characters` }, { status: 400 })
  try {
    return NextResponse.json({ sent: await postMessage(space, text, requestId) })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
