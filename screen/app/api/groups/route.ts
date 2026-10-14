import { NextResponse } from 'next/server'
import { createGroup, listGroups, moveChat, renameGroup } from '@/lib/groups.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const body = async (req: Request): Promise<Record<string, unknown> | null> => {
  try {
    const b = await req.json()
    return typeof b === 'object' && b !== null ? b : null
  } catch {
    return null
  }
}

export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ groups: listGroups() })
}

/** `{ name }` creates a group. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await body(req)
  return NextResponse.json({ group: createGroup(b?.name) })
}

/** `{ id, name }` renames a group. */
export async function PATCH(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await body(req)
  const group = typeof b?.id === 'string' ? renameGroup(b.id, b.name) : null
  return group ? NextResponse.json({ group }) : NextResponse.json({ error: 'no such group' }, { status: 404 })
}

/** `{ chat, group }` puts a chat in that group; `group: null` takes it out of every group. */
export async function PUT(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await body(req)
  const group = b?.group
  const groups = typeof b?.chat === 'string' && (group === null || typeof group === 'string') ? moveChat(b.chat, group) : null
  return groups ? NextResponse.json({ groups }) : NextResponse.json({ error: 'no such group' }, { status: 404 })
}
