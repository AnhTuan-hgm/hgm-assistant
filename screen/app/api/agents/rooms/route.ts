import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { createRoom, deleteRoom, listRooms, setMembers } from '@/lib/rooms.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** `?group=`: the meeting rooms (lib/rooms.mjs). The first read ever makes the three he started with, their chats in that group. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ rooms: listRooms(new URL(req.url).searchParams.get('group') ?? '') })
}

/** `{ name, chair, members, group }`: his New room. */
export async function POST(req: Request) {
  return write(req, (b) => createRoom(b, typeof b.group === 'string' ? b.group : ''))
}

/** `{ id, members }`: his + or × on a face in the room's header. */
export async function PUT(req: Request) {
  return write(req, (b) => setMembers(b.id, b.members))
}

/** `{ id }`: his delete, after the are-you-sure. Its chat stays, in the chair's History. */
export async function DELETE(req: Request) {
  return write(req, (b) => deleteRoom(b.id))
}

// JSON only, like the other writes; answers the rooms as they now stand.
async function write(req: Request, change: (b: Record<string, never>) => unknown) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'bad body' }, { status: 400 })
  try {
    change(b)
    return NextResponse.json({ rooms: listRooms() })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 })
  }
}
