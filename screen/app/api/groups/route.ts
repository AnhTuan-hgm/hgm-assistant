import { NextResponse } from 'next/server'
import { FOLDER_COLORS, createGroup, deleteGroup, listGroups, moveChat, moveGroup, renameGroup, setColor, setStarred } from '@/lib/groups.mjs'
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

/** `{ id, name?, starred?, color? }` renames, stars and/or recolours a group; `{ id, target, after? }` moves it next to another. */
export async function PATCH(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await body(req)
  const id = typeof b?.id === 'string' ? b.id : null
  if (id && typeof b?.target === 'string') {
    const groups = moveGroup(id, b.target, b.after === true)
    return groups ? NextResponse.json({ groups }) : NextResponse.json({ error: 'no such group' }, { status: 404 })
  }
  if (!id || (b?.name === undefined && typeof b?.starred !== 'boolean' && b?.color === undefined)) return NextResponse.json({ error: 'nothing to change' }, { status: 400 })
  if (b?.color !== undefined && !FOLDER_COLORS.includes(b.color as string)) return NextResponse.json({ error: 'unknown color' }, { status: 400 })
  let group = null
  if (b?.name !== undefined) group = renameGroup(id, b.name)
  if (typeof b?.starred === 'boolean') group = setStarred(id, b.starred)
  if (b?.color !== undefined) group = setColor(id, b.color)
  return group ? NextResponse.json({ group }) : NextResponse.json({ error: 'no such group' }, { status: 404 })
}

/** `{ id }` deletes a group; its chats become ungrouped. */
export async function DELETE(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await body(req)
  return typeof b?.id === 'string' && deleteGroup(b.id) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'no such group' }, { status: 404 })
}

/** `{ chat, group, target?, after? }` puts a chat in that group (next to `target`, else at the top); `group: null` takes it out of every group. */
export async function PUT(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await body(req)
  const group = b?.group
  const groups = typeof b?.chat === 'string' && (group === null || typeof group === 'string') ? moveChat(b.chat, group, typeof b.target === 'string' ? b.target : null, b.after === true) : null
  return groups ? NextResponse.json({ groups }) : NextResponse.json({ error: 'no such group' }, { status: 404 })
}
