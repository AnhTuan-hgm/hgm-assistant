import { NextResponse } from 'next/server'
import { closeChatBrains, patchLiveChats } from '@/lib/brain.mjs'
import { cleanPatch, deleteChat, listChats, updateChat } from '@/lib/chats.mjs'
import { moveChat } from '@/lib/groups.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const body = async (req: Request): Promise<Record<string, unknown> | undefined> => {
  try {
    return await req.json()
  } catch {
    return undefined
  }
}

export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ chats: listChats() })
}

/** Rename from a chat's menu, { id, title }, or pin one to the top of its agent's chats, { id, pinned }. A chat open in some tab gets the change too. */
export async function PATCH(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await body(req)
  const patch = cleanPatch(b)
  if (Object.keys(patch).length === 0) return NextResponse.json({ error: 'nothing to change' }, { status: 400 })
  const chat = updateChat(b?.id, patch)
  if (!chat) return NextResponse.json({ error: 'no such chat' }, { status: 404 })
  patchLiveChats(chat.id, patch)
  return NextResponse.json({ chat: { id: chat.id, title: chat.title } })
}

/** Delete for good: { id }. Live brains on it close first so none writes it back, then it leaves its group. */
export async function DELETE(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const id = (await body(req))?.id
  if (typeof id !== 'string') return NextResponse.json({ error: 'no chat id' }, { status: 400 })
  closeChatBrains(id)
  if (!deleteChat(id)) return NextResponse.json({ error: 'no such chat' }, { status: 404 })
  moveChat(id, null)
  return NextResponse.json({ ok: true })
}
