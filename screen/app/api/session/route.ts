import { NextResponse } from 'next/server'
import { createBrain, releaseBrain } from '@/lib/brain.mjs'
import { getChat } from '@/lib/chats.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'

/**
 * Body `{ chat }` reopens that saved chat, joining its live brain when it has one; no body starts a new one, and
 * `{ agent }` a new one with that AI team agent (lib/agents.mjs). Returns the turns for the page to show.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  let body: unknown
  try {
    body = await req.json()
  } catch {
    body = undefined // no body: a new chat
  }
  const b = typeof body === 'object' && body !== null ? (body as { chat?: unknown; agent?: unknown }) : {}
  const wanted = b.chat
  const chat = wanted === undefined ? null : getChat(wanted)
  if (wanted !== undefined && !chat) return NextResponse.json({ error: 'no such chat' }, { status: 404 })
  return NextResponse.json(createBrain(chat, typeof b.agent === 'string' ? b.agent : ''))
}

export async function DELETE(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  let body: unknown
  try {
    body = await req.json()
  } catch {
    body = undefined
  }
  if (typeof body !== 'object' || body === null) return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  const { session } = body as { session?: string }
  if (session) releaseBrain(session) // another page may share this brain
  return NextResponse.json({ ok: true })
}
