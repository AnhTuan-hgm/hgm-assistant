import { NextResponse } from 'next/server'
import { listSpaces } from '@/lib/gchat.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** His Chat spaces, direct messages and group chats for the Chat view (app/gchat), latest first. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  try {
    return NextResponse.json({ spaces: await listSpaces() })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
