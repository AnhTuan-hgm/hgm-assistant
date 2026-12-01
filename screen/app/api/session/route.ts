import { NextResponse } from 'next/server'
import { brainForChat, createBrain, releaseBrain } from '@/lib/brain.mjs'
import { getChat } from '@/lib/chats.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { roomOf } from '@/lib/rooms.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * `?chat=<id>`: whether a turn is under way in that chat now, for a page whose tab is behind and so has no event stream
 * (app/page.tsx): the tab row still shows its working dot, and marks it when the reply is ready.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ busy: Boolean(brainForChat(new URL(req.url).searchParams.get('chat') ?? '')?.busy) })
}

/**
 * Body `{ chat }` reopens that chat, joining its live brain when it has one; no body starts a new one, `{ agent }` a new
 * one with that AI team agent (lib/agents.mjs) and `{ group }` a new one that joins that group when first saved.
 * Returns the turns for the page to show, the chat's agent, and whether it is a meeting room's.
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
  const b = typeof body === 'object' && body !== null ? (body as { chat?: unknown; agent?: unknown; group?: unknown }) : {}
  const wanted = b.chat
  // A chat whose first reply is still coming is not on disk yet; its live brain has it (AnhTuan's Loom, 2026-10-28).
  const chat = wanted === undefined ? null : (getChat(wanted) ?? (typeof wanted === 'string' ? (brainForChat(wanted)?.chat ?? null) : null))
  if (wanted !== undefined && !chat) return NextResponse.json({ error: 'no such chat' }, { status: 404 })
  const session = createBrain(chat, typeof b.agent === 'string' ? b.agent : '', typeof b.group === 'string' ? b.group : '')
  // A meeting room is a chat of its chair's: the page keeps it out of the chair's tint (lib/agents.mjs chatTint).
  return NextResponse.json({ ...session, room: Boolean(roomOf(session.chat)) })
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
